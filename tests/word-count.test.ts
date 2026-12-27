import { test } from "node:test";
import assert from "node:assert/strict";
import { countMarkdown, countWords } from "../src/modules/word-count/core.ts";
import { CountIndex, isNote, restoreCounts } from "../src/modules/word-count/stats.ts";

const both = { showNotes: true, showFolders: true };
const entry = (words: number) => ({ words, mtime: 42, size: 500 });

test("matches the desktop Word status bar for mixed writing samples", () => {
  for (const [text, words] of [
    ["你好，世界！", 6], ["你好,世界!", 6], ["Hello, world!", 2],
    ["人工智能 AI 2026", 6], ["研究发现，AI 提高了 12.5%。", 11],
    ["研究表明，AI可提高效率。", 12], ["AI-driven research 3.14 12.5%", 4],
  ] as const) {
    assert.equal(countWords(text), words, text);
    assert.equal(countMarkdown(text), words, text);
  }
});

test("whitespace, Chinese punctuation, large numbers, non-BMP CJK and Latin compounds", () => {
  assert.equal(countMarkdown(" \t\r\n\n"), 0);
  assert.equal(countMarkdown("𠀀，汉。"), 4);
  assert.equal(countMarkdown("a-b 1,234.00 don't R&D B2B"), 5);
  assert.equal(countMarkdown("图".repeat(12680)), 12680);
});

test("metadata and formatting do not inflate the word count", () => {
  const s = "\uFEFF---\r\ntitle: 测试\r\ntags: [one,two]\r\n---\r\n# 标题\n\n正文 **bold** *斜体*";
  assert.equal(countMarkdown(s), 7);
  assert.equal(countMarkdown("正文\n\n---\n\n结论"), 4);
  assert.equal(countMarkdown("---\n---\n"), 0);
  assert.equal(countMarkdown("正文 ^abc-123"), 2);
  assert.equal(countMarkdown("**Hello**, _world_!"), 2);
  assert.equal(countMarkdown("- [ ] 任务\n- [x] 完成\n\n1. one\n2. two"), 6);
});

test("tables, links and aliases contribute only the text that belongs to this note", () => {
  assert.equal(countMarkdown("| 项目 | 值 |\n| --- | ---: |\n| GDP | 10.5 |"), 5);
  assert.equal(countMarkdown("[查看](<参考文献/paper 1.pdf> \"title\") [[项目/说明|阅读]]"), 4);
  assert.equal(countMarkdown("[first][ref]\n\n[ref]: https://example.org"), 1);
  assert.equal(countMarkdown("[[目录/说明.md]] [[图.png]]"), 2);
  assert.equal(countMarkdown("[图表](https://site.com/page_(a))"), 2);
  assert.equal(countMarkdown("内容[^1]\n\n[^1]: 说明"), 4);
});

test("never follows or counts transclusions, images, code blocks or comments", () => {
  const s = ["![[附件库/图表-001.png|500]]", "![图片标题](https://a.b/c.jpg)", "![[另文#解释]]",
    "![[论文.pdf#page=7]]", "![alt][image]", "", "[image]: ../plot.png"].join("\n");
  assert.equal(countMarkdown(s), 0);
  assert.equal(countMarkdown("图 %%不计\n省略%% 表 <!-- 忽略 -->"), 2);
  assert.equal(countMarkdown("<!-- 注释 -->留下"), 2);
  assert.equal(countMarkdown("甲\n\n```js\nconst x = '代码';\n```\n\n~~~\n内容\n~~~\n乙"), 2);
  assert.equal(countMarkdown("> ```\n> 跳过\n> ```\n\n正文"), 2);
  assert.equal(countMarkdown("正文\n\n    code line\n    测试"), 2);
  assert.equal(countMarkdown("正文\n\n```js\n注释"), 2);
});

test("keeps displayed text in callouts and inline markup", () => {
  assert.equal(countMarkdown("> [!note] 标题\n> 正文"), 4);
  assert.equal(countMarkdown('<font color="#ff0000">2026年12月</font>'), 4);
  assert.equal(countMarkdown("用 `npm run` 测试"), 5);
});

test("link markup does not separate a word from its punctuation", () => {
  assert.equal(countMarkdown("Hello [world](https://example.org)!"), 2);
  assert.equal(countMarkdown("[Hello](<a page.md> \"an extra title\"), world!"), 2);
  assert.equal(countMarkdown("I can’t [**do** it][ref]."), 4);
  assert.equal(countMarkdown("见[说明](file.md)。"), 4);
});

test("only Markdown notes contribute to the folder tree", () => {
  const index = new CountIndex();
  for (const path of ["pdf", "docx", "txt", "csv", "png", "canvas", "mdx", "mp3", "base", "markdown", "md.bak"]) {
    index.put("图/例." + path, entry(9));
    assert.equal(index.label("图/例." + path, false, both), null);
  }
  assert.equal(index.label("图", true, both), null);
  assert.equal(isNote("a.MD"), true);
  index.put("资料/空白.md", entry(0));
  assert.equal(index.label("资料/空白.md", false, both), "0字");
  assert.equal(index.label("资料", true, both), "1篇·0字");
});

test("compact note and recursive folder labels without spaces or digit grouping", () => {
  const index = new CountIndex();
  for (const [note, n] of [["甲",3250], ["乙",4180], ["实证/甲",2100], ["实证/乙",3150]] as const) {
    index.put("论文/" + note + ".md", entry(n));
  }
  index.put("论文2/甲.md", entry(5));
  index.put("论文/附件库/a.pdf", entry(500));
  assert.equal(index.label("论文/实证/甲.md", false, both), "2100字");
  assert.equal(index.label("论文/实证", true, both), "2篇·5250字");
  assert.equal(index.label("论文", true, both), "4篇·12680字");
  assert.equal(index.label("论文/附件库", true, both), null);
  assert.equal(index.label("论文/甲.md", false, { ...both, showNotes: false }), null);
  assert.equal(index.label("论文", true, { ...both, showFolders: false }), null);
  assert.equal(index.label("论文", true, { ...both, showNotes: false }), "4篇·12680字");
});

test("repeated changes, moves and deletes do not double count", () => {
  const index = new CountIndex();
  index.put("a/b/c.md", entry(5));
  index.put("a/b/c.md", entry(10));
  index.put("a/b/c.md", entry(10));
  assert.equal(index.label("a", true, both), "1篇·10字");
  index.remove("a/b/c.md");
  index.remove("a/b/c.md");
  index.put("a/c.md", entry(10));
  assert.equal(index.label("a/b", true, both), null);
  assert.equal(index.label("a", true, both), "1篇·10字");
  index.clear();
  assert.equal(index.label("a", true, both), null);
});

test("cached counts contain no text and never restore dirty edits or invalid records", () => {
  const index = new CountIndex();
  index.put("笔记.md", entry(8));
  index.put("修改中.md", { ...entry(12), mtime: -1 });
  assert.deepEqual(index.snapshot(), [["笔记.md", 42, 500, 8]]);
  assert.deepEqual(restoreCounts({}).size, 0);
  const restored = restoreCounts([...index.snapshot(), ["test.pdf",1,2,3], ["bad.md",1,2,-1],
    ["bad.md",1,"",1], [false,1,2,3], ["a.md",1,2,NaN], null]);
  assert.deepEqual([...restored], [["笔记.md",entry(8)]]);
});
