import { Component, MarkdownView, Notice, TAbstractFile, TFile, TFolder, Vault } from "obsidian";
import type ChineseSuperStudioPlugin from "../../main";
import { countMarkdown } from "./core";
import { ExplorerCounts } from "./explorer";
import { CountIndex, isNote, restoreCounts } from "./stats";

const batchSize = 8;

export class WordCountModule extends Component {
  private readonly index = new CountIndex();
  private readonly pending = new Set<TFile>();
  private readonly edits = new Map<TFile, number>();
  private readonly cacheKey: string;
  private display?: ExplorerCounts;
  private running = false;
  private reading = false;
  private saveTimer: number | null = null;
  private manual = false;
  private errors = 0;

  constructor(private readonly plugin: ChineseSuperStudioPlugin) {
    super();
    this.cacheKey = plugin.manifest.id + ":word-count:v1";
  }

  onload(): void {
    this.running = true;
    const { workspace, vault } = this.plugin.app;
    workspace.onLayoutReady(() => {
      if (!this.running) return;
      this.display = this.addChild(new ExplorerCounts(this.plugin.app, this.index, () => this.plugin.settings.wordCount));
      this.registerEvent(vault.on("create", file => this.changed(file)));
      this.registerEvent(vault.on("modify", file => this.changed(file)));
      this.registerEvent(vault.on("delete", file => this.removed(file)));
      this.registerEvent(vault.on("rename", (file, oldPath) => this.moved(file, oldPath)));
      this.registerEvent(workspace.on("editor-change", (_, info) => {
        const file = info.file;
        if (!file || !isNote(file.path)) return;
        window.clearTimeout(this.edits.get(file));
        this.edits.set(file, window.setTimeout(() => {
          this.edits.delete(file);
          this.changed(file);
        }, 500));
      }));
      this.scan(false);
    });
  }

  applySettings(): void {
    this.display?.refresh();
  }

  recount(): void {
    if (this.display) this.scan(true);
  }

  private scan(manual: boolean): void {
    const { app } = this.plugin;
    this.manual = manual;
    this.errors = 0;
    this.pending.clear();
    this.index.clear();
    let cache = restoreCounts(null);
    if (!manual) {
      try {
        cache = restoreCounts(app.loadLocalStorage(this.cacheKey));
      } catch { /* 缓存不可用时从笔记重建。 */ }
    }
    for (const file of app.vault.getMarkdownFiles()) {
      const entry = cache.get(file.path);
      if (entry && file.stat.mtime === entry.mtime && file.stat.size === entry.size) {
        this.index.put(file.path, entry);
      } else {
        this.pending.add(file);
      }
    }
    this.display?.refresh();
    this.startReading();
  }

  private changed(file: TAbstractFile): void {
    if (!(file instanceof TFile) || !isNote(file.path) || this.edits.has(file)) return;
    this.pending.add(file);
    this.startReading();
  }

  private removed(file: TAbstractFile): void {
    if (file instanceof TFile) {
      if (!isNote(file.path)) return;
      this.index.remove(file.path);
      this.pending.delete(file);
      window.clearTimeout(this.edits.get(file));
      this.edits.delete(file);
    } else {
      for (const path of this.index.files.keys()) {
        if (path.startsWith(file.path + "/")) this.index.remove(path);
      }
    }
    this.updated();
  }

  // Obsidian 可能同时通知文件夹和其子文件改名。按完整路径迁移已有记录，重复通知不累加。
  private moved(file: TAbstractFile, oldPath: string): void {
    if (file instanceof TFile && !isNote(oldPath) && !isNote(file.path)) return;
    const moveNote = (next: TFile, previous: string) => {
      const entry = this.index.files.get(previous);
      this.index.remove(previous);
      if (!isNote(next.path)) return;
      if (entry && entry.mtime === next.stat.mtime && entry.size === next.stat.size) {
        this.index.put(next.path, entry);
      } else if (entry || !this.index.files.has(next.path)) {
        this.changed(next);
      }
    };
    if (file instanceof TFile) moveNote(file, oldPath);
    if (file instanceof TFolder) {
      Vault.recurseChildren(file, child => {
        if (child instanceof TFile) moveNote(child, oldPath + child.path.slice(file.path.length));
      });
    }
    this.updated();
  }

  private startReading(): void {
    if (this.reading || !this.running) return;
    this.reading = true;
    void this.drain();
  }

  private async drain(): Promise<void> {
    while (this.running && this.pending.size) {
      const batch: TFile[] = [];
      for (const file of this.pending) {
        this.pending.delete(file);
        batch.push(file);
        if (batch.length >= batchSize) break;
      }
      await Promise.all(batch.map(file => this.read(file)));
      if (!this.running) return;
      this.display?.refresh();
      // 批次之间交回主线程，避免初次索引阻塞编辑器。
      if (this.pending.size) await new Promise(resolve => window.setTimeout(resolve, 0));
    }
    this.reading = false;
    if (!this.running) return;
    this.updated();
    if (this.manual) {
      this.manual = false;
      const skipped = this.errors ? "，未能读取 " + this.errors + " 篇" : "";
      new Notice("已重新统计 " + this.index.files.size + " 篇笔记" + skipped);
    }
  }

  private async read(file: TFile): Promise<void> {
    const { vault, workspace } = this.plugin.app;
    const { path, stat: { mtime, size } } = file;
    if (!isNote(path) || vault.getFileByPath(path) !== file) return;
    try {
      const saved = await vault.cachedRead(file);
      if (!this.running || this.pending.has(file) || file.path !== path || vault.getFileByPath(path) !== file ||
          mtime !== file.stat.mtime || size !== file.stat.size) return;
      let text = saved;
      for (const leaf of workspace.getLeavesOfType("markdown")) {
        const view = leaf.view;
        if (view instanceof MarkdownView && view.file === file && view.getMode() === "source") {
          text = view.editor.getValue();
          break;
        }
      }
      const onDisk = text === saved || text === saved.replace(/\r\n?/g, "\n");
      this.index.put(path, { mtime: onDisk ? mtime : -1, size, words: countMarkdown(text) });
    } catch (error) {
      this.errors++;
      console.warn("Chinese Super Studio · 字数统计未能读取笔记", error);
    }
  }

  private updated(): void {
    this.display?.refresh();
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.save(), 1600);
  }

  private save(): void {
    this.saveTimer = null;
    try {
      this.plugin.app.saveLocalStorage(this.cacheKey, this.index.snapshot());
    } catch { /* 本机存储空间不足时，当前会话仍可正常统计。 */ }
  }

  onunload(): void {
    this.running = false;
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    if (this.display) this.save();
    for (const timer of this.edits.values()) window.clearTimeout(timer);
    this.edits.clear();
    this.pending.clear();
  }
}
