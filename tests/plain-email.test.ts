import { test } from "node:test";
import assert from "node:assert/strict";
import { Text } from "@codemirror/state";
import { NodeType, Tree } from "@lezer/common";
import { emailSpans, isEmailTarget, shouldBlockEmailEvent } from "../src/modules/plain-email/core.ts";

// Obsidian 编辑器的语法节点快照。只保留要验证的标记和对应文本。
function renderTokens(tokens: [string, string][], end?: number) {
  const source = tokens.map(([, value]) => value).join("");
  const doc = Text.of(source.split("\n"));
  const offsets: number[] = [];
  let at = 0;
  const children = tokens.map(([name, value], i) => {
    offsets.push(at);
    at += value.length;
    return new Tree(NodeType.define({ id: i + 1, name }), [], [], value.length);
  });
  const tree = new Tree(NodeType.none, children, offsets, doc.length);
  return emailSpans(doc, tree, { from: 0, to: end ?? doc.length })
    .map(({ from, to }) => doc.sliceString(from, to));
}

test("recognizes Outlook aliases, plus tags, international addresses and mailto parameters", () => {
  for (const target of [
    "first.last@example.org", "first_last+orders@example.org", "用户@示例.中国",
    "邮件：a@ex.com，b@ex.net", "a@ex.com/b@ex.net", "MAILTO:a@ex.org?subject=Hello",
  ]) assert.equal(isEmailTarget(target), true, target);
  assert.equal(isEmailTarget('<mailto:me@example.org> "收件人"', true), true);
});

test("leaves web links, file paths, and links to notes named like emails alone", () => {
  for (const url of [
    "https://site.tld/path?email=x@example.org", "ftp://user@site.tld", "www.site.tld/@me",
    "notes/name@example.org", "https://x.test/?to=mailto:x@example.org", "tel:1234", "just text",
  ]) assert.equal(isEmailTarget(url), false, url);
  assert.equal(isEmailTarget("name@example.org", true), false);
});

test("only Obsidian URL tokens are marked, including headings and autolinks", () => {
  assert.deepEqual(renderTokens([
    ["header_header-1_url", "a@ex.com"], ["text", " <"], ["link_url", "b@ex.com"],
    ["text", "> "], ["inline-code", "c@ex.com"], ["hmd-codeblock", "d@ex.com"],
    ["hmd-internal-link", "e@ex.com"], ["strong_url", "f@ex.com"],
  ]), ["a@ex.com", "<b@ex.com>", "f@ex.com"]);
});

test("covers a formatted mailto label, its destination and icon without changing the next link", () => {
  assert.deepEqual(renderTokens([
    ["formatting_formatting-link_link_strong", "["], ["link_strong", "写信"],
    ["formatting_formatting-link_link_strong", "]"], ["formatting_formatting-link-string_string_url", "("],
    ["string_strong_url", "mailto:hello@ex.org?subject=标题"], ["formatting_formatting-link-string_string_url", ")"],
    ["formatting_formatting-link_link", "["], ["link", "网页"], ["text", "]("],
    ["string_url", "https://ex.org/@user"], ["text", ")"],
  ]), ["[写信](mailto:hello@ex.org?subject=标题)"]);
});

test("resolves mail references defined beyond the viewport, ignoring examples in code", () => {
  assert.deepEqual(renderTokens([
    ["formatting_formatting-link_link", "["], ["link", "邮件"], ["text", "]["],
    ["hmd-footref2_string_url", "ID"], ["text", "] "],
    ["formatting_formatting-link_link", "["], ["hmd-barelink_link", "code"], ["text", "]\n\n"],
    ["HyperMD-footnote", "[id]: mailto:x@ex.com"], ["text", "\n"],
    ["hmd-codeblock", "[code]: mailto:x@ex.com"],
  ], 15), ["[邮件][ID]"]);
});

test("blocks clicks with and without modifiers, middle clicks and link drags", () => {
  for (const type of ["click", "auxclick", "dragstart"]) {
    for (const extra of [{}, {metaKey:true}, {ctrlKey:true}, {shiftKey:true}, {button:1}]) {
      assert.ok(shouldBlockEmailEvent({ type, button: 0, ...extra } as MouseEvent));
    }
  }
});

test("preserves caret placement, drag selection and Shift selection", () => {
  for (const type of ["mousedown", "mouseup", "pointerdown", "pointerup"]) {
    for (const extra of [{}, { shiftKey: true }]) {
      assert.equal(shouldBlockEmailEvent({ type, button: 0, ...extra } as MouseEvent), false);
    }
    assert.ok(shouldBlockEmailEvent({ type, button: 0, metaKey: true } as MouseEvent));
    assert.ok(shouldBlockEmailEvent({ type, button: 1 } as MouseEvent));
  }
});
