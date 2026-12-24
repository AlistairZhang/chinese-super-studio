import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TIME_COLOR,
  TIME_PRESETS,
  TOP_SECTION_ID,
  applyMenuPosition,
  buildTimestampOutput,
  formatDateOnly,
  formatDateTimeMinute,
  normalizeHexColor,
  normalizeMenuPosition,
  wrapWithColor,
} from "../src/modules/time-marker/core.ts";

test("formats date as YYYY年MM月DD日", () => {
  const d = new Date(2026, 11, 24, 23, 0, 15);
  assert.equal(formatDateOnly(d), "2026年12月24日");
});

test("formats date and minute as YYYY年MM月DD日HH:mm", () => {
  const d = new Date(2026, 11, 24, 23, 0, 15);
  assert.equal(formatDateTimeMinute(d), "2026年12月24日23:00");
});

test("pads single-digit month, day, hour, and minute", () => {
  const d = new Date(2026, 2, 5, 8, 7, 0);
  assert.equal(formatDateOnly(d), "2026年03月05日");
  assert.equal(formatDateTimeMinute(d), "2026年03月05日08:07");
});

test("handles midnight correctly", () => {
  const d = new Date(2026, 0, 1, 0, 0, 0);
  assert.equal(formatDateTimeMinute(d), "2026年01月01日00:00");
});

test("exposes exactly two presets (date and datetime)", () => {
  assert.equal(TIME_PRESETS.length, 2);
  const d = new Date(2026, 11, 24, 23, 0, 0);
  assert.equal(TIME_PRESETS[0].format(d), "2026年12月24日");
  assert.equal(TIME_PRESETS[1].format(d), "2026年12月24日23:00");
});

test("normalizeMenuPosition validates and falls back cleanly", () => {
  assert.equal(normalizeMenuPosition("top"), "top");
  assert.equal(normalizeMenuPosition("insert"), "insert");
  assert.equal(normalizeMenuPosition("clipboard"), "clipboard");
  assert.equal(normalizeMenuPosition("bottom"), "bottom");
  assert.equal(normalizeMenuPosition("unknown"), "top");
  assert.equal(normalizeMenuPosition(null, "insert"), "insert");
});

test("applyMenuPosition moves item and custom section to front for top", () => {
  const existing = { id: "copy" };
  let assignedSection = "";
  const item = {
    setSection(s: string) {
      assignedSection = s;
    },
  };
  const menu = {
    sections: ["selection", "clipboard", "insert"],
    items: [existing, item],
  };

  applyMenuPosition(menu, item, "top");

  assert.equal(assignedSection, TOP_SECTION_ID);
  assert.equal(menu.sections[0], TOP_SECTION_ID);
  assert.equal(menu.items[0], item);
});

test("applyMenuPosition falls back to selection section if menu.sections is absent", () => {
  let assignedSection = "";
  const item = { setSection(s: string) { assignedSection = s; } };
  applyMenuPosition({}, item, "top");
  assert.equal(assignedSection, "selection");
});

test("applyMenuPosition sets native sections for insert and clipboard, and leaves bottom unset", () => {
  const assigned: string[] = [];
  const makeItem = () => ({ setSection(s: string) { assigned.push(s); } });

  applyMenuPosition({}, makeItem(), "insert");
  applyMenuPosition({}, makeItem(), "clipboard");
  applyMenuPosition({}, makeItem(), "bottom");

  assert.deepEqual(assigned, ["insert", "clipboard"]);
});

test("wrapWithColor wraps timestamp with font color tag when enabled", () => {
  assert.equal(
    wrapWithColor("2026年12月24日23:14", true, "#ff0000"),
    '<font color="#ff0000">2026年12月24日23:14</font>',
  );
  assert.equal(
    wrapWithColor("2026年12月24日", false, "#ff0000"),
    "2026年12月24日",
  );
});

test("normalizeHexColor expands 3-digit hex and rejects invalid strings", () => {
  assert.equal(normalizeHexColor("#F00"), "#ff0000");
  assert.equal(normalizeHexColor(" #1a2B3c "), "#1a2b3c");
  assert.equal(normalizeHexColor("red"), DEFAULT_TIME_COLOR);
  assert.equal(normalizeHexColor('"><script>'), DEFAULT_TIME_COLOR);
});

test("buildTimestampOutput appends newline when addNewlineAfter is enabled", () => {
  assert.equal(
    buildTimestampOutput("2026年12月24日23:24", {
      enableColor: true,
      color: "#ff0000",
      addNewlineAfter: true,
    }),
    '<font color="#ff0000">2026年12月24日23:24</font>\n',
  );
  assert.equal(
    buildTimestampOutput("2026年12月24日", {
      enableColor: false,
      color: "#ff0000",
      addNewlineAfter: true,
    }),
    "2026年12月24日\n",
  );
  assert.equal(
    buildTimestampOutput("2026年12月24日23:24", {
      enableColor: true,
      color: "#ff0000",
      addNewlineAfter: false,
    }),
    '<font color="#ff0000">2026年12月24日23:24</font>',
  );
});
