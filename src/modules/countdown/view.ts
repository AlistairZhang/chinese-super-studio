import { Component, setIcon } from "obsidian";
import type { OutlineModule } from "../outline";
import { Countdown, countdownRows, dayText, localDay, urgency } from "./core";
import { CountdownEditor } from "./editor";

export class CountdownView extends Component {
  private el!: HTMLElement;
  private list!: HTMLElement;
  private editor?: CountdownEditor;
  private lastItems?: readonly Countdown[];
  private lastDay = "";

  constructor(private readonly outline: OutlineModule, private readonly parent: HTMLElement) {
    super();
  }

  onload(): void {
    this.el = this.parent.createEl("section", { cls: "cs-countdown", attr: { "aria-label": "倒计时" } });
    // 重新打开倒计时开关时，日历可能已经挂载。
    this.parent.insertBefore(this.el, this.parent.querySelector(".cs-calendar"));
    const header = this.el.createDiv({ cls: "cs-countdown-header" });
    header.createSpan({ text: "倒计时" });
    const add = header.createEl("button", {
      cls: "cs-countdown-add", attr: { type: "button", "aria-label": "添加倒计时" },
    });
    setIcon(add, "plus");
    this.list = this.el.createDiv({ cls: "cs-countdown-list" });
    this.registerDomEvent(add, "click", () => this.openEditor());
    this.registerDomEvent(this.list, "click", event => {
      const row = (event.target as Element | null)?.closest<HTMLButtonElement>(".cs-countdown-row");
      const item = row && this.outline.settings.countdowns.find(entry => entry.id === row.dataset.id);
      if (item) this.openEditor(item);
    });

    const win = this.el.win;
    let timer: number;
    const refreshClock = () => {
      win.clearTimeout(timer);
      this.refresh();
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = win.setTimeout(refreshClock, tomorrow.getTime() - now.getTime() + 100);
    };
    this.register(() => win.clearTimeout(timer));
    this.registerDomEvent(win, "focus", refreshClock);
    this.registerDomEvent(this.el.ownerDocument, "visibilitychange", refreshClock);
    refreshClock();
  }

  refresh(): void {
    const items = this.outline.settings.countdowns;
    const today = localDay();
    if (this.lastItems === items && this.lastDay === today) return;
    this.lastItems = items;
    this.lastDay = today;
    const scroll = this.list.scrollTop;
    this.list.empty();
    for (const { item, days } of countdownRows(items, today)) {
      const label = item.title + "，" + item.date + "，" + dayText(days) + "，点击编辑或删除";
      const row = this.list.createEl("button", {
        cls: "cs-countdown-row",
        attr: { type: "button", "data-id": item.id, "data-urgency": urgency(days), "aria-label": label },
      });
      row.createSpan({ cls: "cs-countdown-title", text: item.title });
      row.createEl("time", { cls: "cs-countdown-days", text: dayText(days), attr: { datetime: item.date } });
    }
    this.list.scrollTop = scroll;
  }

  private openEditor(item?: Countdown): void {
    if (this.editor) return;
    this.editor = new CountdownEditor(this.outline.app, item, async change => {
      await this.outline.saveCountdown(change);
      if (change.type === "delete") return;
      const id = change.type === "add" ? this.outline.settings.countdowns.at(-1)?.id : change.id;
      const row = this.list.findAll(".cs-countdown-row").find(button => button.dataset.id === id);
      row?.scrollIntoView({ block: "nearest" });
    }, () => { this.editor = undefined; });
    this.editor.open();
  }

  onunload(): void {
    this.editor?.close();
    this.el.remove();
  }
}
