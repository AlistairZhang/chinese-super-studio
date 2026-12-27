/*
 * 笔记左侧栏（每个 Markdown 窗格一个实例）。
 * 移植自 lzjin426/obsidian-feishu-outline（MIT 许可，Copyright (c) 2026 Fullstop）。
 *
 * 与原插件的区别：目录始终显示，去掉了展开／收起按钮、悬停提示、
 * Escape 收起和“展开／收起目录”命令；宽度与标题显示可在设置中调整。
 */

import { Component, MarkdownRenderer, MarkdownView } from "obsidian";
import { DiaryCalendar } from "../calendar/view";
import { CountdownView } from "../countdown/view";
import { TaskView } from "../tasks/view";
import type { OutlineModule } from "./index";
import {
  OutlineEntry,
  activeHeadingIndex,
  outlineEntries,
  outlineInset,
  outlinePanelWidth,
  outlineSignature,
} from "./core";

const RENDER_BATCH = 8;
const GAP = 16;

interface WindowWithResizeObserver extends Window {
  ResizeObserver: typeof ResizeObserver;
}

export class OutlineOverlay extends Component {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly host: HTMLElement;

  private root!: HTMLElement;
  private panel!: HTMLElement;
  private title!: HTMLElement;
  private list!: HTMLElement;
  private calendar: DiaryCalendar | null = null;
  private countdown: CountdownView | null = null;
  private tasks: TaskView | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private entries: OutlineEntry[] = [];
  private rows: HTMLButtonElement[] = [];
  private signature = "";
  private destroyed = false;
  private active = -1;
  private generation = 0;
  private renderedGeneration = -1;
  private renderComponent: Component | null = null;
  private frame: number | null = null;
  private layoutDirty = true;
  private readonly observedBodies = new WeakSet<Element>();
  private navigation: { index: number; attempts: number } | null = null;

  constructor(private readonly outline: OutlineModule, readonly view: MarkdownView) {
    super();
    this.doc = view.containerEl.ownerDocument;
    this.win = this.doc.defaultView ?? window;
    this.host = view.contentEl;
  }

  onload(): void {
    this.host.addClass("cs-outline-host");
    this.root = this.host.createDiv({ cls: "cs-outline-root", attr: { "aria-label": "笔记左侧栏" } });
    this.panel = this.root.createEl("nav", { cls: "cs-outline-panel", attr: { "aria-label": "文档目录" } });
    this.title = this.panel.createDiv({ cls: "cs-outline-title" });
    this.list = this.panel.createDiv({ cls: "cs-outline-list" });
    this.applySettings();

    this.registerDomEvent(this.panel, "keydown", (e) => this.onKeyDown(e));
    this.registerDomEvent(this.list, "click", (e) => {
      const row = (e.target as HTMLElement | null)?.closest?.("button.cs-outline-heading") as HTMLElement | null;
      if (!row || !this.list.contains(row)) return;
      e.preventDefault();
      e.stopPropagation();
      this.navigate(Number(row.dataset.index));
    });
    // 以捕获方式监听滚动，同时兼容编辑模式和阅读模式，无需依赖 CodeMirror 内部实现。
    this.registerDomEvent(this.host, "scroll", () => this.scheduleFrame(), { capture: true, passive: true });
    this.registerDomEvent(this.win, "resize", () => this.scheduleFrame(true));

    const widths = new WeakMap<Element, number>();
    // 使用窗格所在窗口的 ResizeObserver，兼容弹出窗口。
    const Observer = (this.win as WindowWithResizeObserver).ResizeObserver;
    const resize = new Observer((records: ResizeObserverEntry[]) => {
      let reflow = false;
      for (const record of records) {
        const width = record.contentRect.width;
        if (Math.abs(width - (widths.get(record.target) ?? -1)) > 0.5) reflow = true;
        widths.set(record.target, width);
      }
      this.scheduleFrame(reflow);
    });
    this.resizeObserver = resize;
    resize.observe(this.host);
    this.register(() => resize.disconnect());

    this.refresh();
  }

  /** 设置变更后重新布局，无需重新渲染标题中的 Markdown。 */
  applySettings(): void {
    const { showTitle, titleOverflow, showCalendar, showCountdown, showTasks } = this.outline.settings;
    this.title.toggleClass("cs-outline-hidden", !showTitle);
    if (showTasks && !this.tasks) {
      this.tasks = this.addChild(new TaskView(this.outline, this.view, this.root));
    } else if (!showTasks && this.tasks) {
      this.removeChild(this.tasks);
      this.tasks = null;
      this.calendar?.fileChanged();
    }
    this.root.toggleClass("cs-with-countdown", showCountdown);
    if (showCountdown && !this.countdown) {
      this.countdown = this.addChild(new CountdownView(this.outline, this.root));
    } else if (!showCountdown && this.countdown) {
      this.removeChild(this.countdown);
      this.countdown = null;
    } else {
      this.countdown?.refresh();
    }
    this.root.toggleClass("cs-with-calendar", showCalendar);
    if (showCalendar && !this.calendar) {
      this.calendar = this.addChild(new DiaryCalendar(this.outline, this.view, this.root));
    } else if (!showCalendar && this.calendar) {
      this.removeChild(this.calendar);
      this.calendar = null;
    }
    const wrap = titleOverflow === "wrap";
    if (this.root.hasClass("cs-outline-wrap") !== wrap) {
      this.root.toggleClass("cs-outline-wrap", wrap);
      // 行高改变后，下一帧重新定位当前章节，避免高亮项移出可视区。
      this.setActive(-1);
    }
    this.scheduleFrame(true);
  }

  calendarFileChanged(path: string): void {
    this.calendar?.fileChanged(path);
  }

  tasksChanged(): void {
    const wasVisible = this.root.hasClass("cs-with-tasks");
    this.tasks?.refresh();
    this.calendar?.refresh();
    this.calendar?.fileChanged();
    this.scheduleFrame(wasVisible !== this.root.hasClass("cs-with-tasks"));
  }

  refresh(): void {
    const file = this.view.file;
    if (this.destroyed || !file) return;
    this.calendar?.refresh();
    const entries = outlineEntries(this.outline.app.metadataCache.getFileCache(file)?.headings, this.view.data);
    const signature = outlineSignature(file.path, entries);
    this.title.setText(file.basename);
    this.title.setAttr("aria-label", file.basename);
    this.root.dataset.path = file.path;
    if (signature !== this.signature) {
      this.navigation = null;
      this.signature = signature;
      this.entries = entries;
      this.active = -1;
      this.generation++;
      this.clearRenderedLabels();
      this.list.empty();
      this.rows = entries.map((entry, index) => {
        const row = this.list.createEl("button", {
          cls: "cs-outline-heading",
          attr: {
            type: "button",
            "aria-label": entry.text,
            "data-index": String(index),
            "data-line": String(entry.line),
          },
        });
        row.setCssProps({ "--cs-outline-depth": String(entry.depth) });
        row.createSpan({ cls: "cs-outline-label", text: entry.text });
        return row;
      });
      if (!entries.length) this.list.createDiv({ cls: "cs-outline-empty", text: "暂无标题" });
      void this.renderLabels();
    }
    this.scheduleFrame(true);
  }

  private clearRenderedLabels(): void {
    if (this.renderComponent) {
      this.removeChild(this.renderComponent);
      this.renderComponent = null;
    }
    this.renderedGeneration = -1;
  }

  /** 用 Obsidian 的 Markdown 渲染器显示标题，使公式、加粗、行内代码正常呈现。 */
  private async renderLabels(): Promise<void> {
    const generation = this.generation;
    const file = this.view.file;
    if (this.destroyed || !file || this.renderedGeneration === generation) return;
    this.renderedGeneration = generation;
    const component = this.addChild(new Component());
    this.renderComponent = component;
    // 分批并行渲染；每批都校验 generation，快速切换笔记时不会显示过期的公式。
    for (let start = 0; start < this.entries.length; start += RENDER_BATCH) {
      if (this.destroyed || generation !== this.generation) break;
      await Promise.all(this.entries.slice(start, start + RENDER_BATCH).map(async (entry, offset) => {
        const row = this.rows[start + offset];
        const label = row?.querySelector(".cs-outline-label");
        if (!label) return;
        const rendered = createSpan({ cls: "cs-outline-label" });
        try {
          // 开头加一个零宽连接符，避免“1. 标题”之类被渲染成有序列表，渲染后再去掉。
          await MarkdownRenderer.render(this.outline.app, `\u2060${entry.text}`, rendered, file.path, component);
          const firstText = this.doc.createTreeWalker(rendered, NodeFilter.SHOW_TEXT).nextNode() as Text | null;
          if (firstText?.data.startsWith("\u2060")) firstText.deleteData(0, 1);
          // 目录项本身负责跳转，标题中的链接不能再产生第二个点击行为。
          rendered.querySelectorAll("a").forEach((anchor) => {
            const span = createSpan();
            span.append(...Array.from(anchor.childNodes));
            anchor.replaceWith(span);
          });
          if (!this.destroyed && generation === this.generation && label.isConnected) label.replaceWith(rendered);
        } catch (error) {
          // 渲染失败时保留原文标题。
          console.warn("[Chinese Super Studio] 目录标题渲染失败，已保留原文。", error);
        }
      }));
    }
    if (!this.destroyed && generation === this.generation) this.scheduleFrame(true);
  }

  private layout(): void {
    const reading = this.view.getMode() === "preview";
    const body = this.host.querySelector<HTMLElement>(reading ? ".markdown-preview-sizer" : ".cm-sizer");
    const scroller = this.host.querySelector<HTMLElement>(reading ? ".markdown-preview-view" : ".cm-scroller");
    if (!body || !scroller || !this.host.clientWidth || !body.getBoundingClientRect().width) return;
    if (!this.observedBodies.has(body)) {
      this.observedBodies.add(body);
      this.resizeObserver?.observe(body);
    }

    // 先测量主题原本的页面位置，不能从已经收窄的页面推算原始留白，否则反复缩放会漂移。
    this.host.setCssProps({ "--cs-outline-inset": "0px" });
    this.host.removeClass("cs-outline-reflow");
    const hostBounds = this.host.getBoundingClientRect();
    const bodyLeft = body.getBoundingClientRect().left - hostBounds.left;
    const padding = parseFloat(this.win.getComputedStyle(scroller).paddingLeft) || 0;
    this.host.setCssProps({ "--cs-outline-base-padding": `${padding}px` });

    const maxWidth = Math.min(this.outline.settings.maxWidth, hostBounds.width * 0.38);
    this.root.setCssProps({
      "--cs-outline-min-width": `${Math.min(this.calendar || this.countdown || this.root.hasClass("cs-with-tasks") ? 220 : 120, maxWidth)}px`,
      "--cs-outline-max-width": `${maxWidth}px`,
    });
    const preferredWidth = this.root.getBoundingClientRect().width;
    const width = outlinePanelWidth(preferredWidth, bodyLeft - GAP);
    this.root.setCssProps({ "--cs-outline-max-width": `${width}px` });

    const inset = outlineInset(width + GAP, bodyLeft, padding);
    this.host.setCssProps({ "--cs-outline-inset": `${inset}px` });
    this.host.toggleClass("cs-outline-reflow", inset > 0);
  }

  private position(): void {
    const area = this.view.getMode() === "preview"
      ? this.host.querySelector(".markdown-preview-view")
      : this.host.querySelector(".markdown-source-view .cm-scroller");
    if (!area || !area.getBoundingClientRect().height) return;
    const top = Math.max(0, area.getBoundingClientRect().top - this.host.getBoundingClientRect().top);
    this.root.setCssProps({ "--cs-outline-top": `${top}px` });
  }

  private navigate(index: number): void {
    const entry = this.entries[index];
    if (!entry || !this.view.file || this.destroyed) return;
    // 公开 API 在阅读与编辑模式下都使用源文件行号，且不会改变光标和选区。
    this.view.currentMode.applyScroll(entry.line);
    // 阅读模式的行号到像素映射是近似的，等目标渲染出来后再精确对齐到标题。
    this.navigation = this.view.getMode() === "preview" ? { index, attempts: 0 } : null;
    this.setActive(index);
    this.scheduleFrame();
  }

  private updateActive(): void {
    if (!this.view.currentMode || this.destroyed) return;
    const line = this.view.currentMode.getScroll();
    if (this.view.getMode() === "preview") {
      const area = this.host.querySelector(".markdown-preview-view");
      if (area) {
        const top = area.getBoundingClientRect().top;
        const heading = this.readingHeadings().filter((node) => node.getBoundingClientRect().top <= top + 2).pop();
        if (heading) {
          const text = heading.getAttribute("data-heading");
          const matches = this.entries.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.text === text);
          if (matches.length) {
            matches.sort((a, b) => Math.abs(a.entry.line - line) - Math.abs(b.entry.line - line));
            this.setActive(matches[0].index);
            return;
          }
        }
      }
    }
    this.setActive(activeHeadingIndex(this.entries, line));
  }

  private readingHeadings(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>(".markdown-preview-sizer :is(h1,h2,h3,h4,h5,h6)[data-heading]"));
  }

  private alignNavigation(): void {
    if (!this.navigation) return;
    if (this.view.getMode() !== "preview") {
      this.navigation = null;
      return;
    }
    const { index } = this.navigation;
    const area = this.host.querySelector<HTMLElement>(".markdown-preview-view");
    if (!area) {
      this.navigation = null;
      return;
    }
    const top = area.getBoundingClientRect().top;
    const matches = this.readingHeadings().filter((node) => node.getAttribute("data-heading") === this.entries[index]?.text);
    matches.sort((a, b) => Math.abs(a.getBoundingClientRect().top - top) - Math.abs(b.getBoundingClientRect().top - top));
    if (matches.length) {
      area.scrollTop += matches[0].getBoundingClientRect().top - top;
      this.navigation = null;
    } else if (++this.navigation.attempts < 10) this.scheduleFrame();
    else this.navigation = null;
  }

  private setActive(index: number): void {
    if (index === this.active) return;
    const previous = this.rows[this.active];
    if (previous) {
      previous.removeClass("is-active");
      previous.removeAttribute("aria-current");
    }
    this.active = index;
    const row = this.rows[index];
    if (!row) return;
    row.addClass("is-active");
    row.setAttribute("aria-current", "location");
    // 让当前章节始终出现在目录可视范围内。
    const rowBounds = row.getBoundingClientRect();
    const bounds = this.list.getBoundingClientRect();
    if (rowBounds.top < bounds.top || rowBounds.height > bounds.height) {
      this.list.scrollTop += rowBounds.top - bounds.top;
    } else if (rowBounds.bottom > bounds.bottom) {
      this.list.scrollTop += rowBounds.bottom - bounds.bottom;
    }
  }

  scheduleFrame(reflow = false): void {
    this.layoutDirty ||= reflow;
    if (this.destroyed || this.frame !== null) return;
    this.frame = this.win.requestAnimationFrame(() => {
      this.frame = null;
      if (this.destroyed) return;
      const needsLayout = this.layoutDirty;
      this.layoutDirty = false;
      if (needsLayout) this.layout();
      this.position();
      this.alignNavigation();
      this.updateActive();
    });
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const focused = this.rows.indexOf(this.doc.activeElement as HTMLButtonElement);
    let index: number;
    if (event.key === "Home") index = 0;
    else if (event.key === "End") index = this.rows.length - 1;
    else index = Math.max(0, Math.min(this.rows.length - 1, focused + (event.key === "ArrowDown" ? 1 : -1)));
    const row = this.rows[index];
    if (row) {
      event.preventDefault();
      row.focus();
    }
  }

  onunload(): void {
    this.destroyed = true;
    this.generation++;
    if (this.frame !== null) this.win.cancelAnimationFrame(this.frame);
    this.root?.remove();
    this.host.removeClass("cs-outline-host", "cs-outline-reflow");
    this.host.setCssProps({
      "--cs-outline-inset": "",
      "--cs-outline-base-padding": "",
    });
  }
}
