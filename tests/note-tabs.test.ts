import { test } from "node:test";
import assert from "node:assert/strict";
import type { TFile, ViewState, Workspace, WorkspaceLeaf } from "obsidian";
import { isNoteClick, NoteTabOpener } from "../src/modules/note-tabs/core.ts";

const file = (path: string) => ({ path } as TFile);
const note = (path: string) => ({ type: "markdown", state: { file: path } });

function fixture(initial: ViewState = note("A.md")) {
  const opener = new NoteTabOpener();
  const tabs: WorkspaceLeaf[] = [];
  const revealed: WorkspaceLeaf[] = [];
  const opened: string[] = [];
  const add = (state: ViewState) => {
    const leaf = {
      getViewState: () => state,
      async openFile(target: TFile, options: { active: boolean }) {
        assert.equal(options.active, true);
        opened.push(target.path);
        await Promise.resolve();
        state = note(target.path);
        current = leaf;
      },
    } as WorkspaceLeaf;
    tabs.push(leaf);
    return leaf;
  };
  const first = add(initial);
  let current = first;
  const workspace = {
    getMostRecentLeaf: () => current,
    getLeavesOfType: (type: string) => tabs.filter(t => t.getViewState().type === type),
    getLeaf: (type: string) => {
      assert.equal(type, "tab");
      if (current.getViewState().type === "empty") return current;
      current = add({ type: "empty" });
      return current;
    },
    iterateAllLeaves: (visit: (tab: WorkspaceLeaf) => void) => tabs.forEach(visit),
    createLeafInParent: (_parent: unknown, index: number) => {
      assert.equal(index, tabs.indexOf(current) + 1);
      current = add({ type: "empty" });
      return current;
    },
    revealLeaf: async (tab: WorkspaceLeaf) => {
      revealed.push(tab);
      current = tab;
    },
  } as unknown as Workspace;
  return { tabs, first, add, revealed, opened, open: (path: string) => opener.open(workspace, file(path)) };
}

test("new notes keep the current file and switching back never reopens it", async () => {
  const f = fixture();
  await f.open("B.md");
  await f.open("A.md");
  await f.open("A.md");
  assert.equal(f.tabs.length, 2);
  assert.deepEqual(f.opened, ["B.md"]);
  assert.deepEqual(f.revealed, [f.first]);
  assert.deepEqual(f.first.getViewState(), note("A.md"));
});

test("same name, different folders and deferred pinned notes are resolved by full path", async () => {
  const f = fixture(note("一/记录.md"));
  const deferred = f.add({ ...note("二/记录.md"), pinned: true });
  await f.open("二/记录.md");
  await f.open("三/记录.md");
  assert.deepEqual(f.revealed, [deferred]);
  assert.deepEqual(f.opened, ["三/记录.md"]);
  assert.equal(f.tabs.length, 3);
});

test("an already open target takes priority over the active empty tab", async () => {
  const f = fixture({ type: "empty" });
  const daily = f.add(note("2026.12.27.md"));
  await f.open("2026.12.27.md");
  assert.deepEqual(f.revealed, [daily]);
  assert.equal(f.first.getViewState().type, "empty");
  assert.equal(f.opened.length, 0);
});

test("only an unpinned empty tab can be reused", async () => {
  for (const initial of [{ type: "empty" }, { type: "empty", pinned: true },
    { type: "pdf", state: { file: "study.pdf" } }, { type: "canvas" }, { ...note("A.md"), pinned: true }]) {
    const f = fixture(initial);
    await f.open("新笔记.md");
    const reuse = initial.type === "empty" && !initial.pinned;
    assert.equal(f.tabs.length, reuse ? 1 : 2);
    assert.deepEqual(f.first.getViewState(), reuse ? note("新笔记.md") : initial);
  }
});

test("rapid requests for the same path share a single open", async () => {
  const f = fixture();
  await Promise.all([f.open("B.md"), f.open("B.md"), f.open("B.md")]);
  assert.deepEqual(f.opened, ["B.md"]);
  assert.equal(f.tabs.length, 2);
});

test("an empty tab linked to another pane is preserved", async () => {
  const linked = { type: "empty", group: {} as WorkspaceLeaf };
  const f = fixture(linked);
  await f.open("B.md");
  assert.equal(f.tabs.length, 2);
  assert.equal(f.first.getViewState(), linked);
});

test("rapid requests for distinct notes never compete for a loading tab", async () => {
  for (const initial of [note("A.md"), { type: "empty" }]) {
    const f = fixture(initial);
    await Promise.all([f.open("B.md"), f.open("C.md")]);
    assert.deepEqual(f.tabs.slice(-2).map(t => t.getViewState()), [note("B.md"), note("C.md")]);
  }
});

test("a failed open can be retried in the same empty tab", async () => {
  const f = fixture({ type: "empty" });
  const original = f.first.openFile;
  f.first.openFile = async () => { throw new Error("unavailable"); };
  await assert.rejects(f.open("B.md"), /unavailable/);
  f.first.openFile = original;
  await f.open("B.md");
  assert.equal(f.tabs.length, 1);
  assert.deepEqual(f.opened, ["B.md"]);
});

test("only primary note clicks and explicit new-tab clicks are handled", () => {
  const click = (event: Partial<MouseEvent> = {}) => ({ button: 0, ...event } as MouseEvent);
  assert.ok(isNoteClick(click(), false));
  assert.ok(isNoteClick(click({ metaKey: true }), "tab"));
  assert.ok(isNoteClick(click({ ctrlKey: true }), true));
  assert.ok(!isNoteClick(click({ ctrlKey: true }), false));
  assert.ok(!isNoteClick(click({ metaKey: true, altKey: true }), "split"));
  assert.ok(!isNoteClick(click({ metaKey: true, shiftKey: true, altKey: true }), "window"));
  for (const fields of [{ button: 1 }, { button: 2 }, { shiftKey: true }, { altKey: true }, { defaultPrevented: true }]) {
    assert.ok(!isNoteClick(click(fields), false));
  }
});
