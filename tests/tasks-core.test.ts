import assert from "node:assert/strict";
import { test } from "node:test";
import moment from "moment";
import { diaryDate } from "../src/modules/calendar/core.ts";
import { readTasks, completedText, orderedRows, taskSummary } from "../src/modules/tasks/core.ts";

const diary = {folder:"01·日记", format:"YYYY.MM.DD"};
const dateFor = (path: string) => diaryDate(path, diary, moment)?.format("YYYY-MM-DD") ?? null;
const entry = (line: number, task = " ", end = line) => ({
  task, position: { start: {line}, end: {line:end} },
});

test("only the configured diary path and format can supply a due date", () => {
  assert.equal(dateFor("01·日记/2027.01.15.md"), "2027-01-15");
  for (const path of ["其他/2027.01.15.md","01·日记/普通笔记.md","01·日记/2027.02.29.md",
    "01·日记/2027-01-15.md","01·日记/子目录/2027.01.15.md","01·日记/2027.01.15.txt"]) {
    assert.equal(dateFor(path),null);
  }
  assert.equal(diaryDate("2027.01.15.md",null,moment),null);
});

test("nested date formats, vault root, and leap days are recognized strictly", () => {
  const nested = {folder:"/日记/",format:"YYYY/MM/DD"};
  assert.equal(diaryDate("日记/2028/02/29.md",nested,moment)?.format("YYYYMMDD"), "20280229");
  assert.equal(diaryDate("2026-12-27.md",{folder:"/",format:""},moment)?.format("YYYYMMDD"),"20261227");
});

test("future and overdue diary tasks sort by day, all other tasks stay undated", () => {
  const files = new Map(["研究/论文.md","01·日记/2031.01.01.md","01·日记/2026.01.01.md","研究/2027.01.01.md"]
    .map(path=>[path,readTasks(path,"- [ ] 交稿 📅 2030-01-01\n- [ ] 修改",[entry(0),entry(1)])] as const));
  const rows=orderedRows(files,dateFor);
  assert.deepEqual(rows.map(row=>row.date), ["2026-01-01","2026-01-01","2031-01-01","2031-01-01",null,null,null,null]);
  assert.deepEqual(rows.slice(0,2).map(row=>row.task.line),[0,1]);
});

test("only indexed open boxes count, first line is the title and continuation is retained", () => {
  const text="- [ ] 交稿\n    补充附录\n    - [ ] 校对\n- [x] 已完成\n- [/] 进行中\n```\n- [ ] 示例\n```";
  const tasks=readTasks("笔记.md",text,[entry(0," ",1),entry(2),entry(3,"x"),entry(4,"/")]);
  assert.deepEqual(tasks.map(t=>t.title),["交稿","校对"]);
  assert.equal(tasks[0].details,"交稿\n补充附录");
  assert.equal(taskSummary(tasks),"☐ 交稿\n☐ 校对");
});

test("checking a specific duplicate only changes its own checkbox and preserves CRLF", () => {
  const text="- [ ] 修改\r\n- [ ] 修改\r\n- [ ] 修改\r\n";
  const task=readTasks("笔记.md",text,[entry(0),entry(1),entry(2)])[1];
  assert.equal(completedText(text,task),"- [ ] 修改\r\n- [x] 修改\r\n- [ ] 修改\r\n");
  for (const line of ["  * [ ] **检查** [ ]","> - [ ] 校对","\t+ [ ] 复核","12. [ ] 终稿","1) [ ] 终稿"]) {
    const t=readTasks("笔记.md",line,[entry(0)])[0];
    assert.equal(completedText(line,t),line.replace("[ ]","[x]"));
  }
});

test("stale or moved rows cannot be checked", () => {
  const t=readTasks("笔记.md","第一行\n- [ ] 校对",[entry(1)])[0];
  for (const changed of ["第一行","第一行\n- [ ] 交稿","\n第一行\n- [ ] 校对","第一行\n- [x] 校对"]) {
    assert.throws(()=>completedText(changed,t));
  }
});

test("calendar hover summaries remain compact and empty tasks remain accessible", () => {
  const lines=Array.from({length:7},(_,i)=>i===0?"- [ ] ":"- [ ] 条目"+i);
  const tasks=readTasks("笔记.md",lines.join("\n"),lines.map((_,i)=>entry(i)));
  assert.equal(tasks[0].title,"未命名待办");
  assert.equal(taskSummary(tasks).split("\n").length,6);
  assert.ok(taskSummary(tasks).endsWith("另有 2 项"));
  assert.equal(taskSummary([]),"");
});
