import { Component, MarkdownView } from "obsidian";
import type ChineseSuperStudioPlugin from "../../main";
import type { OutlineSettings } from "../../settings";
import { CountdownChange, changeCountdown } from "../countdown/core";
import { TaskIndex } from "../tasks";
import { OutlineOverlay } from "./overlay";

/** 为每个打开的 Markdown 窗格挂载笔记左侧栏。 */
export class OutlineModule extends Component {
  private readonly overlays = new Map<MarkdownView, OutlineOverlay>();
  private timer: number | null = null;
  private stopped = false;
  private savingCountdown = false;
  tasks: TaskIndex | null = null;

  constructor(private readonly plugin: ChineseSuperStudioPlugin) {
    super();
  }

  get app() {
    return this.plugin.app;
  }

  get settings(): OutlineSettings {
    return this.plugin.settings.outline;
  }

  get noteTabs() {
    return this.plugin.noteTabs;
  }

  async saveCountdown(change: CountdownChange): Promise<void> {
    if (this.stopped || this.savingCountdown) throw new Error("请稍后再试。");
    const previous = this.settings.countdowns;
    const next = changeCountdown(previous, change);
    this.savingCountdown = true;
    try {
      this.settings.countdowns = next;
      await this.plugin.saveSettings();
    } catch (error) {
      this.settings.countdowns = previous;
      this.applySettings();
      console.error("[Chinese Super Studio] 倒计时保存失败", error);
      throw new Error("保存失败，请检查插件设置文件是否可写。");
    } finally {
      this.savingCountdown = false;
    }
  }

  onload(): void {
    const { workspace, metadataCache, vault } = this.app;
    this.syncTasks();
    this.registerEvent(workspace.on("layout-change", () => this.scheduleRefresh()));
    this.registerEvent(workspace.on("active-leaf-change", () => this.scheduleRefresh()));
    this.registerEvent(workspace.on("file-open", () => this.scheduleRefresh()));
    const updateDay = (path: string) => {
      if (!this.settings.showCalendar || !path.endsWith(".md")) return;
      for (const overlay of this.overlays.values()) overlay.calendarFileChanged(path);
    };
    this.registerEvent(vault.on("create", (file) => updateDay(file.path)));
    this.registerEvent(vault.on("delete", (file) => updateDay(file.path)));
    this.registerEvent(vault.on("rename", (file, oldPath) => {
      updateDay(oldPath);
      updateDay(file.path);
      this.scheduleRefresh();
    }));
    this.registerEvent(metadataCache.on("changed", (file) => {
      updateDay(file.path);
      for (const [view, overlay] of this.overlays) {
        if (view.file?.path === file.path) overlay.refresh();
      }
    }));
    workspace.onLayoutReady(() => this.refresh());
  }

  /** 设置变更后，让所有已挂载的目录立即应用新设置。 */
  applySettings(): void {
    this.syncTasks();
    for (const overlay of this.overlays.values()) overlay.applySettings();
  }

  private syncTasks(): void {
    if (this.settings.showTasks && !this.tasks) {
      this.tasks = this.addChild(new TaskIndex(this.app, () => {
        for (const overlay of this.overlays.values()) overlay.tasksChanged();
      }));
    } else if (!this.settings.showTasks && this.tasks) {
      this.removeChild(this.tasks);
      this.tasks = null;
    }
  }

  private scheduleRefresh(): void {
    if (this.stopped) return;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.refresh();
    }, 100);
  }

  private refresh(): void {
    if (this.stopped) return;
    const views = new Set(
      this.app.workspace.getLeavesOfType("markdown")
        .map((leaf) => leaf.view)
        .filter((view): view is MarkdownView => view instanceof MarkdownView && !!view.file),
    );
    for (const [view, overlay] of this.overlays) {
      if (!views.has(view) || !view.containerEl.isConnected) {
        this.removeChild(overlay);
        this.overlays.delete(view);
      }
    }
    for (const view of views) {
      let overlay = this.overlays.get(view);
      if (!overlay && view.containerEl.isConnected) {
        overlay = this.addChild(new OutlineOverlay(this, view));
        this.overlays.set(view, overlay);
      }
      overlay?.refresh();
    }
  }

  onunload(): void {
    this.stopped = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    // 子组件（各窗格目录）由 Component 自动卸载。
    this.overlays.clear();
  }
}
