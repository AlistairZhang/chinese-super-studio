import { test } from "node:test";
import assert from "node:assert/strict";
import moment from "moment";
import { dayLabel, dayState, diaryPath, monthDays, pendingCount, targetDay } from "../src/modules/calendar/core.ts";

const date = (text: string) => moment(text, "YYYY-MM-DD", true);
const iso = (d: moment.Moment) => d.format("YYYY-MM-DD");

test("calendar starts on Monday and keeps six rows across a year boundary", () => {
  const focus = date("2026-12-26");
  const days = monthDays(focus);
  assert.equal(days.length, 42);
  assert.equal(iso(days[0]), "2026-11-30");
  assert.equal(iso(days[41]), "2027-01-10");
  assert.equal(iso(focus), "2026-12-26");
  assert.equal(new Set(days.map(iso)).size, 42);
});

test("calendar includes leap days and every day in a six-week month", () => {
  assert.equal(monthDays(date("2024-02-01")).filter(d => d.month() === 1).length, 29);
  const august = monthDays(date("2027-08-01"));
  assert.equal(iso(august[0]), "2027-07-26");
  assert.equal(iso(august[36]), "2027-08-31");
});

test("daily notes use the configured directory and date format, including subfolders", () => {
  const day = date("2026-12-26");
  assert.equal(diaryPath({ folder: "01·日记", format: "YYYY.MM.DD" }, day), "01·日记/2026.12.26.md");
  assert.equal(diaryPath({ folder: "/笔记/", format: "YYYY/MM/[日记]DD" }, day), "笔记/2026/12/日记26.md");
  assert.equal(diaryPath({ folder: "/", format: "" }, day), "2026-12-26.md");
});

test("a diary with no text or only checked tasks still has a green background", () => {
  assert.equal(dayState(false, 0), "empty");
  assert.equal(dayState(true, pendingCount(undefined)), "journal");
  assert.equal(dayState(true, pendingCount([{ task: "x" }, { task: "X" }, {}])), "journal");
});

test("an unchecked task takes priority and checking the final task restores green", () => {
  const tasks = [{ task: " " }, {}, { task: "x" }, { task: " " }];
  assert.equal(pendingCount(tasks), 2);
  assert.equal(dayState(true, pendingCount(tasks)), "pending");
  tasks[0].task = "x";
  assert.equal(dayState(true, pendingCount(tasks)), "pending");
  tasks[3].task = "x";
  assert.equal(dayState(true, pendingCount(tasks)), "journal");
});

test("accessible date labels include the action or the number of open tasks", () => {
  const day = date("2026-12-26");
  assert.equal(dayLabel(day, false, 0), "2026年12月26日，新建日记");
  assert.equal(dayLabel(day, true, 0), "2026年12月26日，打开日记");
  assert.equal(dayLabel(day, true, 2), "2026年12月26日，有 2 项未完成待办");
});

test("calendar keyboard navigation crosses weeks, leap years and year boundaries", () => {
  const last = date("2026-12-31");
  assert.equal(iso(targetDay(last, "ArrowRight")!), "2027-01-01");
  assert.equal(iso(targetDay(last, "Home")!), "2026-12-28");
  assert.equal(iso(targetDay(last, "End")!), "2027-01-03");
  assert.equal(iso(targetDay(last, "ArrowDown")!), "2027-01-07");
  assert.equal(iso(targetDay(date("2024-03-31"), "PageUp")!), "2024-02-29");
  assert.equal(targetDay(last, "Enter"), null);
  assert.equal(iso(last), "2026-12-31");
});
