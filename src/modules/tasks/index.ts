import { App, Component, ListItemCache, MarkdownView, Notice, TFile } from "obsidian";
import { diaryDate } from "../calendar/core";
import { dailyLocation, moment } from "../calendar/daily";
import { localDay } from "../countdown/core";
import { Task, TaskRow, completedText, orderedRows, readTasks, taskSummary, verifyTaskLine } from "./core";

/** 全库共用一份内存索引。启动时只读取有未完成待办的文件，此后按文件增量更新。 */
export class TaskIndex extends Component {
  private readonly files = new Map<string, Task[]>();
  private readonly reads = new WeakMap<TFile, object>();
  private readonly busy = new Set<Task>();
  private stopped = false;
  private timer: number | null = null;
  private location = dailyLocation(this.app);
  private today = localDay();
  rows: TaskRow[] = [];

  constructor(private readonly app: App, private readonly changed: () => void) {
    super();
  }

  onload(): void {
    const { vault, metadataCache, workspace } = this.app;
    this.registerEvent(metadataCache.on("changed", (file, data, cache) => {
      this.reads.delete(file);
      this.update(file.path, data, cache.listItems);
    }));
    this.registerEvent(vault.on("delete", file => this.forget(file.path)));
    this.registerEvent(vault.on("rename", (file, oldPath) => {
      this.forget(oldPath);
      if (file instanceof TFile && file.extension === "md") void this.read(file);
    }));
    workspace.onLayoutReady(() => { if (!this.stopped) void this.scan(); });
    this.registerDomEvent(window, "focus", () => this.checkDay());
    this.registerDomEvent(activeDocument, "visibilitychange", () => this.checkDay());
    this.registerInterval(window.setInterval(() => this.checkDay(), 30_000));
  }

  private checkDay(): void {
    const location = dailyLocation(this.app);
    const today = localDay();
    if (location?.folder === this.location?.folder && location?.format === this.location?.format && today === this.today) return;
    this.today = today;
    this.location = location;
    this.schedule();
  }

  private async scan(): Promise<void> {
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (this.stopped) return;
      const entries = this.app.metadataCache.getFileCache(file)?.listItems;
      if (entries?.some(item => item.task === " ")) await this.read(file);
    }
  }

  private async read(file: TFile): Promise<void> {
    const path = file.path;
    const entries = this.app.metadataCache.getFileCache(file)?.listItems;
    if (!entries?.some(item => item.task === " ")) {
      this.forget(path);
      return;
    }
    const request = {};
    this.reads.set(file, request);
    try {
      const data = await this.app.vault.cachedRead(file);
      if (!this.stopped && this.reads.get(file) === request && this.app.vault.getFileByPath(path) === file) {
        this.update(path, data, entries);
      }
    } catch (error) {
      console.warn("[Chinese Super Studio] 无法读取待办", path, error);
    }
  }

  private update(path: string, data: string, entries?: ListItemCache[]): void {
    if (!entries?.some(entry => entry.task === " ")) {
      this.forget(path);
      return;
    }
    const next = readTasks(path, data, entries);
    if (!next.length) {
      this.forget(path);
      return;
    }
    const old = this.files.get(path);
    if (old?.length === next.length && old.every((item, i) =>
      item.line === next[i].line && item.raw === next[i].raw && item.details === next[i].details)) return;
    this.files.set(path, next);
    this.schedule();
  }

  private forget(path: string): void {
    if (this.files.delete(path)) this.schedule();
  }

  private schedule(): void {
    if (this.stopped || this.timer !== null) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.rows = orderedRows(this.files, path => diaryDate(path, this.location, moment)?.format("YYYY-MM-DD") ?? null);
      this.changed();
    }, 40);
  }

  summary(path: string): string {
    return taskSummary(this.files.get(path) ?? []);
  }

  async complete(task: Task): Promise<void> {
    if (this.stopped || this.busy.has(task)) return;
    const file = this.app.vault.getFileByPath(task.path);
    if (!file || !this.files.get(task.path)?.includes(task)) {
      new Notice("待办已变化，请在列表更新后重试。");
      return;
    }
    this.busy.add(task);
    try {
      const open = this.app.workspace.getLeavesOfType("markdown")
        .map(leaf => leaf.view)
        .find((view): view is MarkdownView =>
          view instanceof MarkdownView && view.file === file && view.getMode() === "source");
      // 编辑中的笔记从编辑器改一个字符，保留未保存的修改和撤销记录。
      if (open) {
        const editor = open.editor;
        verifyTaskLine(task, editor.getLine(task.line));
        editor.replaceRange("x", { line: task.line, ch: task.column }, { line: task.line, ch: task.column + 1 });
      } else {
        await this.app.vault.process(file, data => completedText(data, task));
      }
      const entries = this.files.get(task.path);
      if (entries?.includes(task)) {
        const remaining = entries.filter(item => item !== task);
        if (remaining.length) this.files.set(task.path, remaining);
        else this.files.delete(task.path);
        this.schedule();
      }
    } catch (error) {
      console.warn("[Chinese Super Studio] 待办未更新", error);
      new Notice("未能勾选，原文可能已变化。请打开笔记核对。");
      if (!this.stopped) await this.read(file);
    } finally {
      this.busy.delete(task);
    }
  }

  onunload(): void {
    this.stopped = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.files.clear();
    this.rows = [];
  }
}
