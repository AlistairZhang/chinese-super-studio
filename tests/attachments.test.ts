import { test } from "node:test";
import assert from "node:assert/strict";
import { Destinations, applyEdits, canEmbed, folderName, imageNumber, isAttachment, makePlan, retarget, sizeLabel, targetFolder } from "../src/modules/attachments/core.ts";
import type { Use } from "../src/modules/attachments/core.ts";

const folder = "附件库";
const dest = (names: string[] = []) => new Destinations(folder, () => names);
const use = (note: string, source = "旧图.png"): Use => ({ note, source, size: 7 });
function tasks(uses: Use[], names: string[] = [], outside: string[] = []) {
  const owners = new Map<string, Set<string>>();
  for (const { note, source } of uses) {
    if (!owners.has(source)) owners.set(source, new Set(outside));
    owners.get(source)!.add(note);
  }
  return makePlan(uses, owners, dest(names), folder);
}

test("only a single visible directory name is accepted", () => {
  assert.equal(folderName("  论文附件  "), "论文附件");
  for (const name of [null, undefined, "", ".", "..", ".obsidian", "../A", "A/B", "A\\B", "/tmp", "a|b", "b#c", "f[d]", "CON", "trailing."]) {
    assert.equal(folderName(name), null, String(name));
  }
  assert.equal(targetFolder("A.md", folder), "附件库");
  assert.equal(targetFolder("一级/二级/文章.md", folder), "一级/二级/附件库");
});

test("control characters are rejected in folder names and sanitized in attachment names", () => {
  for (let code = 0; code < 32; code++) {
    const name = "前" + String.fromCharCode(code) + "后";
    assert.equal(folderName(name), null);
    assert.equal(dest().allocate(name + ".md", "图.png"), "附件库/前-后-001.png");
    assert.equal(dest().allocate("A.md", name + ".pdf"), "附件库/前-后.pdf");
  }
});

test("runs of forbidden characters collapse without changing valid punctuation or Unicode", () => {
  assert.equal(dest().allocate("...还原#\n:\t图-😀.md", "a.jpg"), "附件库/-还原-图-😀-001.jpg");
  assert.equal(dest().allocate("A.md", "图--\r\n#<标题>*.docx"), "附件库/图---标题-.docx");
  assert.equal(dest().allocate("A.md", "目录/研究 数据（甲）.pdf"), "附件库/研究 数据（甲）.pdf");
});

test("attachments exclude notes, canvas files and executable code", () => {
  for (const path of ["a.PNG", "b.JPEG", "c.avif", "d.docx", "f.MP4", "i.mp3", "q.xlsx", "r.pdf", "demo.zip"]) assert.ok(isAttachment(path));
  for (const path of ["abc.md", "a.canvas", "x.js", "a.base", "docx"]) assert.equal(isAttachment(path), false);
});

test("use native embeds for images, audio, video and PDF, plain links for office files", () => {
  for (const file of ["fig.png", "clip.MP4", "voice.wav", "paper.pdf"]) assert.ok(canEmbed(file));
  for (const file of ["data.xlsx", "report.docx", "readme.txt", "backup.zip"]) {
    assert.equal(canEmbed(file), false);
    assert.ok(isAttachment(file));
  }
});

test("per-folder and per-note image sequences span formats, including batches", () => {
  const space = dest();
  assert.equal(space.allocate("项目/A.md", "Pasted image.png"), "项目/附件库/A-001.png");
  assert.equal(space.allocate("项目/A.md", "图.JPG"), "项目/附件库/A-002.JPG");
  assert.equal(space.allocate("项目/B.md", "图.gif"), "项目/附件库/B-001.gif");
  assert.equal(space.allocate("其他/A.md", "图.png"), "其他/附件库/A-001.png");
  assert.equal(space.allocate("A.1.md", "a.svg"), "附件库/A.1-001.svg");
});

test("allocation continues above the maximum, respecting case and Unicode normalization", () => {
  const space = dest(["A-001.png", "a-999.jpg", "A-004.pdf", "A2-1300.png", "A-999a.png", "café-005.png"]);
  assert.equal(space.allocate("A.md", "s.png"), "附件库/A-1000.png");
  assert.equal(space.allocate("cafe\u0301.md", "s.png"), "附件库/cafe\u0301-006.png");
  assert.equal(imageNumber("A.md", "附件库/A-000.png"), null);
  assert.equal(imageNumber("A.md", "A-123.pdf"), null);
});

test("non-images keep their names and collisions are never overwritten", () => {
  const space = dest(["论文.PDF", "论文 (2).pdf"]);
  assert.equal(space.allocate("A.md", "论文.pdf"), "附件库/论文 (3).pdf");
  assert.equal(space.allocate("A.md", "论文.pdf"), "附件库/论文 (4).pdf");
  assert.equal(space.allocate("A.md", "表格.xlsx"), "附件库/表格.xlsx");
  assert.equal(space.allocate("A.md", "稿件.docx"), "附件库/稿件.docx");
  assert.equal(space.allocate("A.md", "new.png"), "附件库/A-001.png");
});

test("two notes, three links, exactly one move and one physical copy", () => {
  const plan = tasks([use("A.md"), use("A.md"), use("B.md")]);
  assert.deepEqual(plan.map(t => [t.kind, t.dest]), [["move", "附件库/A-001.png"], ["copy", "附件库/B-001.png"]]);
  assert.equal(plan.filter(t => t.kind === "copy").reduce((a, t) => a + t.size, 0), 7);
});

test("outside owners retain the original file, selected notes each receive one copy", () => {
  const plan = tasks([use("项目/A.md"), use("项目/B.md")], [], ["项目外/C.md", "画布.canvas"]);
  assert.deepEqual(plan.map(t => [t.kind, t.dest]), [["copy", "项目/附件库/A-001.png"], ["copy", "项目/附件库/B-001.png"]]);
});

test("a correctly named owner keeps its copy even if another note sorts first", () => {
  const source = "附件库/Z-005.png";
  const plan = tasks([use("A.md", source), use("Z.md", source)], ["Z-005.png"]);
  assert.deepEqual(plan.map(t => [t.kind, t.dest]), [["copy", "附件库/A-001.png"]]);
  assert.deepEqual(tasks([use("Z.md", source), use("A.md", "附件库/A-001.png")]), []);
});

test("history uses first occurrence order, ignores repeats and protects occupied numbers", () => {
  const plan = tasks([use("记.md", "后.png"), use("记.md", "前.jpg"), use("记.md", "后.png")], ["记-006.webp"]);
  assert.deepEqual(plan.map(t => t.dest), ["附件库/记-007.png", "附件库/记-008.jpg"]);
});

test("a managed image follows its renamed or moved note with its old number if free", () => {
  const old = { ...use("另一个/新题目.md", "项目/附件库/旧题目-008.jpg"), previousNote: "项目/旧题目.md" };
  assert.equal(tasks([old])[0].dest, "另一个/附件库/新题目-008.jpg");
  assert.equal(tasks([old], ["新题目-008.png"])[0].dest, "另一个/附件库/新题目-009.jpg");
});

test("same-folder shared documents get one independent file per note", () => {
  const plan = tasks([use("A.md", "附件库/文档.pdf"), use("B.md", "附件库/文档.pdf")], ["文档.pdf"]);
  assert.deepEqual(plan.map(t => [t.kind, t.dest]), [["copy", "附件库/文档 (2).pdf"]]);
});

test("wiki embeds, widths, aliases, escaped pipes and PDF page anchors survive", () => {
  const link = (s: string) => retarget(s, "目录/新.png", "新.png");
  assert.equal(link("![[旧.png|420x250]]"), "![[目录/新.png|420x250]]");
  assert.equal(link("[[旧.png|查看原图]]"), "[[目录/新.png|查看原图]]");
  assert.equal(link("![[旧.png\\|500]]"), "![[目录/新.png\\|500]]");
  assert.equal(retarget("[[旧.pdf#page=3|查看]]", "A.pdf", ""), "[[A.pdf#page=3|查看]]");
});

test("Markdown copies preserve title, label and subpath, escaping literal punctuation", () => {
  assert.equal(retarget('![Fig A](foo.png "标题")', "", "pics/a (2).png"), '![Fig A](pics/a%20%282%29.png "标题")');
  assert.equal(retarget("[查看](<paper a.pdf#page=8>)", "", "附件库/A.pdf"), "[查看](<%E9%99%84%E4%BB%B6%E5%BA%93/A.pdf#page=8>)");
  assert.equal(retarget("[旧.png][id]", "", "new.png"), null);
});

test("rewrite indexed locations only, leaving code and unrelated links alone", () => {
  const original = "![[x.png]]", updated = "![[附件库/B-002.png]]";
  const text = original + " \u0060" + original + "\u0060 " + original;
  assert.equal(applyEdits(text, [{start: 0, original, updated}, {start: text.lastIndexOf(original), original, updated}]),
    updated + " \u0060" + original + "\u0060 " + updated);
  assert.throws(() => applyEdits("有变化" + text, [{start: 0, original, updated}]));
  assert.throws(() => applyEdits(text, [{start: 0, original, updated}, {start: 0, original, updated}]));
});

test("preview reports the storage required by copies", () => {
  assert.equal(sizeLabel(0), "0 B");
  assert.equal(sizeLabel(1024), "1.0 KB");
  assert.equal(sizeLabel(2 * 1024 ** 2), "2.0 MB");
});
