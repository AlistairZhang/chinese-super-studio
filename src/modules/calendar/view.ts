import { Component, Keymap, MarkdownView, Notice, moment as obsidianMoment, setIcon } from "obsidian";
import type { Moment } from "moment";
import type { OutlineModule } from "../outline";
import { DailyLocation, dayLabel, dayState, diaryPath, monthDays, pendingCount, targetDay } from "./core";
import { ConfirmDiary, dailyLocation, findOrCreateDiary } from "./daily";

interface DayCell {
  day: Moment;
  path: string;
  button: HTMLButtonElement;
}

// Obsidian 将 moment 声明为命名空间。补上 Moment.js 的函数签名，运行时仍用宿主提供的实例。
const moment = obsidianMoment as typeof obsidianMoment & typeof import("moment");
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

/** 每个 Markdown 窗格保留独立的月份，日期按钮复用，待办变化只刷新当天。 */
export class DiaryCalendar extends Component {
  private readonly app = this.outline.app;
  private el!: HTMLElement;
  private heading!: HTMLElement;
  private grid!: HTMLElement;
  private month = moment().startOf("month");
  private today = moment();
  private location: DailyLocation | null = null;
  private filePath: string | undefined;
  private cells: DayCell[] = [];
  private lastRender = "";
  private confirmModal: ConfirmDiary | null = null;
  private opening = false;
  private stopped = false;

  constructor(
    private readonly outline: OutlineModule,
    private readonly view: MarkdownView,
    private readonly parent: HTMLElement,
  ) {
    super();
  }

  onload(): void {
    this.el = this.parent.createEl("section", { cls: "cs-calendar", attr: { "aria-label": "日记日历" } });
    const header = this.el.createDiv({ cls: "cs-calendar-header" });
    this.heading = header.createDiv({ cls: "cs-calendar-month", attr: { "aria-live": "polite" } });
    const nav = header.createDiv({ cls: "cs-calendar-nav" });
    for (const [offset, text, icon] of [[-1, "上个月", "chevron-left"], [0, "回到本月", ""], [1, "下个月", "chevron-right"]] as const) {
      const button = nav.createEl("button", { attr: { type: "button", title: text, "aria-label": text } });
      if (icon) setIcon(button, icon);
      else button.setText("今");
      this.registerDomEvent(button, "click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.month = offset ? this.month.clone().add(offset, "months") : moment().startOf("month");
        this.refresh();
      });
    }
    const labels = this.el.createDiv({ cls: "cs-calendar-week", attr: { "aria-hidden": "true" } });
    weekdays.forEach((text) => labels.createSpan({ text }));
    this.grid = this.el.createDiv({ cls: "cs-calendar-days" });
    this.cells = monthDays(this.month).map((day, i) => {
      const button = this.grid.createEl("button", {
        cls: "cs-calendar-day",
        attr: { type: "button", "data-index": String(i) },
      });
      return { day, button, path: "" };
    });
    this.registerDomEvent(this.grid, "click", (e) => {
      const cell = this.cellAt(e.target);
      if (!cell) return;
      e.preventDefault();
      e.stopPropagation();
      void this.openDay(cell, Keymap.isModEvent(e));
    });
    this.registerDomEvent(this.grid, "keydown", (e) => this.onKeyDown(e));
    this.registerDomEvent(this.el, "pointerenter", () => this.refresh());
    this.registerDomEvent(this.el.win, "focus", () => this.refresh());
    this.registerInterval(this.el.win.setInterval(() => this.refresh(), 60000));
    this.refresh();
  }

  private cellAt(target: EventTarget | null): DayCell | undefined {
    return this.cells[Number((target as HTMLElement | null)?.dataset?.index)];
  }

  refresh(): void {
    if (this.stopped) return;
    const now = moment();
    const location = dailyLocation(this.app);
    const path = this.view.file?.path;
    const configChanged = location?.folder !== this.location?.folder || location?.format !== this.location?.format;
    if (location && path && (configChanged || path !== this.filePath)) {
      const prefix = location.folder === "/" ? "" : location.folder + "/";
      if (path.startsWith(prefix)) {
        const date = moment(path.slice(prefix.length, -3), location.format, true);
        if (date.isValid() && diaryPath(location, date) === path) this.month = date.startOf("month");
      }
    } else if (!this.today.isSame(now, "day") && this.month.isSame(this.today, "month")) {
      this.month = now.clone().startOf("month");
    }
    this.today = now;
    this.location = location;
    this.filePath = path;
    const key = JSON.stringify([this.month.format("YYYY-MM"), now.format("YYYY-MM-DD"), location, path]);
    if (this.lastRender === key) return;
    this.lastRender = key;
    this.heading.setText(this.month.format("YYYY年M月"));
    const days = monthDays(this.month);
    let tabbable = 0;
    for (const [index, cell] of this.cells.entries()) {
      const day = days[index];
      cell.day = day;
      cell.path = location ? diaryPath(location, day) : "";
      cell.button.setText(String(day.date()));
      cell.button.dataset.date = day.format("YYYY-MM-DD");
      cell.button.toggleClass("is-outside", !this.month.isSame(day, "month"));
      cell.button.toggleClass("is-open-note", !!cell.path && cell.path === path);
      cell.button.tabIndex = -1;
      if (day.isSame(now, "day")) cell.button.setAttr("aria-current", "date");
      else cell.button.removeAttribute("aria-current");
      if (day.isSame(this.month, "month") && (day.date() === 1 || day.isSame(now, "day"))) tabbable = index;
      this.paint(cell);
    }
    const current = this.cells.find((c) => c.path === path && c.day.isSame(this.month, "month"));
    (current ?? this.cells[tabbable]).button.tabIndex = 0;
  }

  fileChanged(path: string): void {
    for (const cell of this.cells) if (cell.path === path) this.paint(cell);
  }

  private paint({ path, day, button }: DayCell): void {
    const file = path ? this.app.vault.getFileByPath(path) : null;
    const pending = file ? pendingCount(this.app.metadataCache.getFileCache(file)?.listItems) : 0;
    const label = path ? dayLabel(day, !!file, pending) : "请先启用「日记」核心插件";
    button.dataset.state = dayState(!!file, pending);
    button.setAttr("title", label);
    button.setAttr("aria-label", label);
  }

  private onKeyDown(e: KeyboardEvent): void {
    const cell = this.cellAt(e.target);
    if (!cell || e.metaKey || e.ctrlKey || e.altKey) return;
    const next = targetDay(cell.day, e.key);
    if (!next) return;
    e.preventDefault();
    e.stopPropagation();
    if (!this.month.isSame(next, "month")) {
      this.month = next.clone().startOf("month");
      this.refresh();
    }
    for (const c of this.cells) {
      c.button.tabIndex = c.day.isSame(next, "day") ? 0 : -1;
      if (c.button.tabIndex === 0) c.button.focus({ preventScroll: true });
    }
  }

  private async openDay({ path, day }: DayCell, newLeaf: ReturnType<typeof Keymap.isModEvent>): Promise<void> {
    if (this.opening || this.stopped) return;
    if (!path) {
      new Notice("请先启用「日记」核心插件。");
      return;
    }
    this.opening = true;
    try {
      const file = await findOrCreateDiary(this.app, day, path, async () => {
        if (!this.outline.settings.confirmNewDiary) return true;
        return new Promise<boolean>((resolve) => {
          this.confirmModal = new ConfirmDiary(this.app, path, resolve);
          this.confirmModal.open();
        });
      });
      if (!file || this.stopped) return;
      const tabs = this.outline.noteTabs;
      if (tabs && newLeaf !== "split" && newLeaf !== "window") {
        await tabs.open(file);
        return;
      }
      const { leaf } = this.view;
      const target = newLeaf || leaf.getViewState().pinned
        ? this.app.workspace.getLeaf(newLeaf || "tab") : leaf;
      await target.openFile(file, { active: true });
      if (target === leaf) {
        this.month = day.clone().startOf("month");
        this.refresh();
      }
    } catch (error) {
      console.error("[Chinese Super Studio] 无法打开日记", error);
      new Notice("无法打开日记，请检查日记目录和日期格式。");
    } finally {
      this.confirmModal = null;
      this.opening = false;
    }
  }

  onunload(): void {
    this.stopped = true;
    this.confirmModal?.close();
    this.el?.remove();
  }
}
