import { Component, MarkdownView, Notice, setIcon } from "obsidian";
import { daysLeft, localDay } from "../countdown/core";
import type { OutlineModule } from "../outline";
import type { Task, TaskRow } from "./core";

export class TaskView extends Component {
  private el!: HTMLElement;
  private list!: HTMLElement;
  private count!: HTMLElement;
  private rows: TaskRow[] = [];

  constructor(
    private readonly outline: OutlineModule,
    private readonly view: MarkdownView,
    private readonly parent: HTMLElement,
  ) {
    super();
  }

  onload(): void {
    this.el = this.parent.createEl("section", { cls: "cs-tasks" });
    this.parent.insertBefore(this.el, this.parent.querySelector(".cs-countdown, .cs-calendar"));
    const header = this.el.createEl("button", {
      cls: "cs-tasks-header", attr: { type: "button", "aria-expanded": "true" },
    });
    header.createSpan({ text: "待办事项" });
    this.count = header.createSpan({ cls: "cs-tasks-count" });
    const arrow = header.createSpan({ cls: "cs-tasks-arrow" });
    setIcon(arrow, "chevron-down");
    this.list = this.el.createDiv({ cls: "cs-tasks-list" });
    this.registerDomEvent(header, "click", () => {
      this.list.hidden = !this.list.hidden;
      header.setAttr("aria-expanded", String(!this.list.hidden));
    });
    this.registerDomEvent(this.list, "click", event => {
      const target = event.target as Element | null;
      const row = target?.closest<HTMLElement>(".cs-task-row");
      const task = row && this.rows[Number(row.dataset.index)]?.task;
      if (!task) return;
      event.preventDefault();
      event.stopPropagation();
      if (target?.closest("input")) void this.outline.tasks?.complete(task);
      else void this.open(task);
    });
    this.refresh();
  }

  refresh(): void {
    this.rows = this.outline.tasks?.rows ?? [];
    this.el.hidden = !this.rows.length;
    this.parent.toggleClass("cs-with-tasks", !!this.rows.length);
    this.count.setText(String(this.rows.length));
    const scroll = this.list.scrollTop;
    this.list.empty();
    const today = localDay();
    const grouped = this.rows[0]?.date != null && this.rows[this.rows.length - 1]?.date === null;
    this.el.toggleClass("cs-tasks-grouped", grouped);
    for (const [index, { task, date }] of this.rows.entries()) {
      if (grouped && (index === 0 || (!date && this.rows[index - 1].date))) {
        this.list.createDiv({ cls: "cs-task-group", text: date ? "日记待办" : "其他待办" });
      }
      const row = this.list.createDiv({ cls: "cs-task-row", attr: { "data-index": String(index) } });
      row.createEl("input", { type: "checkbox", attr: { "aria-label": "标记为已完成" } });
      const due = date ? daysLeft(date, today) : null;
      const info = date && due !== null
        ? "截止 " + date.replace(/-/g, ".") + (due < 0 ? " · 已逾期 " + -due + " 天" : "")
        : task.path.slice(0, -3);
      const button = row.createEl("button", {
        cls: "cs-task-open", attr: { type: "button", "aria-label": task.details + "\n" + info },
      });
      button.createSpan({ cls: "cs-task-label", text: task.title });
      if (date && due !== null) {
        const label = due === 0 ? "今天" : due === 1 ? "明天" : date.slice(5).replace("-", ".");
        button.createEl("time", {
          cls: "cs-task-date", text: label,
          attr: { datetime: date, "data-due": due < 0 ? "past" : due === 0 ? "today" : "future" },
        });
      }
    }
    this.list.scrollTop = scroll;
  }

  private async open(task: Task): Promise<void> {
    const { vault, workspace } = this.outline.app;
    const file = vault.getFileByPath(task.path);
    if (!file) {
      new Notice("找不到这条待办的原笔记。");
      return;
    }
    try {
      let leaf = this.view.leaf;
      if (this.view.file !== file) {
        if (this.outline.noteTabs) {
          await this.outline.noteTabs.open(file);
          const target = workspace.getLeavesOfType("markdown").find(l => l.getViewState().state?.file === file.path);
          if (!target) return;
          leaf = target;
        } else {
          if (leaf.getViewState().pinned) leaf = workspace.getLeaf("tab");
          await leaf.openFile(file, { active: true, eState: { line: task.line } });
        }
      }
      const target = leaf.view;
      if (!(target instanceof MarkdownView) || target.file !== file) return;
      if (target.getMode() === "preview") {
        target.currentMode.applyScroll(task.line);
      } else {
        const pos = { line: task.line, ch: 0 };
        target.editor.setCursor(pos);
        target.editor.scrollIntoView({ from: pos, to: pos }, true);
        target.editor.focus();
      }
    } catch (error) {
      console.warn("[Chinese Super Studio] 无法定位待办", error);
      new Notice("无法定位待办，请检查原笔记。");
    }
  }

  onunload(): void {
    this.el.remove();
    this.parent.removeClass("cs-with-tasks");
  }
}
