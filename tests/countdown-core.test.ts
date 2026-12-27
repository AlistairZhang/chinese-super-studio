import { test } from "node:test";
import assert from "node:assert/strict";
import {
  changeCountdown, countdownRows, daysLeft, dayText, localDay, readCountdowns, urgency,
} from "../src/modules/countdown/core.ts";

test("the local calendar date changes at midnight, independent of the time zone", () => {
  const lastMinute = new Date(2026, 11, 31, 23, 59, 59);
  assert.equal(localDay(lastMinute), "2026-12-31");
  assert.equal(daysLeft("2027-01-01", localDay(lastMinute)), 1);
  lastMinute.setSeconds(60);
  assert.equal(daysLeft("2027-01-01", localDay(lastMinute)), 0);
});

test("countdowns use civil days even during leap years and DST shifts", () => {
  assert.equal(daysLeft("2028-03-01", "2028-02-28"), 2);
  assert.equal(daysLeft("2027-03-01", "2027-02-28"), 1);
  assert.equal(daysLeft("2026-03-09", "2026-03-07"), 2);
  assert.equal(daysLeft("2026-11-02", "2026-10-31"), 2);
  assert.equal(daysLeft("2026-12-31", "2027-01-01"), -1);
});

test("urgency thresholds and labels include the due day and expired dates", () => {
  assert.deepEqual([-1,0,1,14,15,30,31].map(urgency), ["past","urgent","urgent","urgent","soon","soon","later"]);
  assert.deepEqual([-3,0,1,12].map(dayText), ["已过 3 天","今天","1 天","12 天"]);
});

test("today first, then future dates, then most recently expired, retaining tie order", () => {
  const items = [1, 6, 5, 2, 4, 5].map((n,i) => ({ id:String(i), title:"交稿", date:"2027-01-0"+n }));
  const rows = countdownRows(items, "2027-01-04");
  assert.deepEqual(rows.map(row => row.days), [0,1,1,2,-2,-3]);
  assert.deepEqual(rows.map(row => row.item.id), ["4","2","5","1","3","0"]);
  assert.equal(items[0].date, "2027-01-01");
});

test("same-name items keep separate identities after changes, sorting and a JSON round trip", () => {
  const first = changeCountdown([], { type:"add", title:" 交稿 ", date:"2027-03-18" });
  const both = changeCountdown(first, { type:"add", title:"交稿", date:"2027-02-28" });
  const restored = readCountdowns(JSON.parse(JSON.stringify(both)));
  assert.deepEqual(restored, both);
  assert.notEqual(both[0].id, both[1].id);
  assert.equal(both[0].title,"交稿");
  const { item } = countdownRows(restored, "2027-02-10")[0];
  const edited = changeCountdown(restored, {type:"edit", id:item.id, title:"修订稿", date:"2027-05-01"});
  assert.deepEqual(edited[0],first[0]);
  assert.equal(countdownRows(edited, "2027-02-10")[1].item.title,"修订稿");
  const deleted = changeCountdown(edited, {type:"delete",id:item.id});
  assert.deepEqual(deleted,first);
  assert.throws(() => changeCountdown(deleted,{type:"edit",id:item.id,title:"过期编辑", date:"2027-06-02"}));
});

test("blank names, missing dates and impossible calendar days cannot be saved", () => {
  for (const date of ["","2027-02-29","2026-11-31","2026-13-01","0000-01-01","2026-1-1","invalid"]) {
    assert.throws(() => changeCountdown([], { type:"add",title:"初稿",date }));
  }
  assert.throws(() => changeCountdown([], {type:"add",title:"  ",date:"2027-01-01"}));
});

test("old settings start empty and valid records survive malformed entries", () => {
  const ok = { id:"1", title:"论文送审", date:"2027-01-16" };
  assert.deepEqual(readCountdowns(undefined), []);
  assert.deepEqual(readCountdowns({}), []);
  assert.deepEqual(readCountdowns([null,ok,{},ok,{...ok,id:"2",date:"2027-02-29"}]), [ok]);
});
