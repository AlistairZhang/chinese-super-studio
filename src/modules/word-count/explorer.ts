import { App, Component } from "obsidian";
import type { CountIndex, DisplayOptions } from "./stats";

const attr = "data-cs-word-count";
const rows = ".nav-file-title[data-path], .nav-folder-title[data-path]";

// 文件列表会在滚动、折叠和切换布局时重建行。只装饰已有行，不改标题或文件名。
export class ExplorerCounts extends Component {
  private readonly roots = new Map<HTMLElement, MutationObserver>();
  private frame: number | null = null;

  constructor(private readonly app: App, private readonly index: CountIndex,
    private readonly options: () => DisplayOptions) {
    super();
  }

  onload(): void {
    this.registerEvent(this.app.workspace.on("layout-change", () => this.attach()));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.attach()));
    this.attach();
  }

  private attach(): void {
    const roots = new Set(this.app.workspace.getLeavesOfType("file-explorer")
      .map(leaf => leaf.view.containerEl));
    for (const root of this.roots.keys()) {
      if (!roots.has(root)) this.detach(root);
    }
    for (const root of roots) {
      if (this.roots.has(root)) continue;
      const observer = new MutationObserver(() => this.refresh());
      observer.observe(root, { subtree: true, childList: true, attributeFilter: ["data-path", "contenteditable"] });
      this.roots.set(root, observer);
    }
    this.refresh();
  }

  refresh(): void {
    if (this.frame !== null || !this.roots.size) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = null;
      const options = this.options();
      for (const root of this.roots.keys()) {
        root.querySelectorAll<HTMLElement>(rows).forEach(row => {
          const editing = row.querySelector('[contenteditable="true"]');
          const label = editing ? null : this.index.label(row.dataset.path ?? "", row.hasClass("nav-folder-title"), options);
          if (label === row.getAttribute(attr)) return;
          if (label === null) row.removeAttribute(attr);
          else row.setAttribute(attr, label);
        });
      }
    });
  }

  private detach(root: HTMLElement): void {
    this.roots.get(root)?.disconnect();
    this.roots.delete(root);
    root.querySelectorAll("[" + attr + "]").forEach(row => row.removeAttribute(attr));
  }

  onunload(): void {
    if (this.frame !== null) window.cancelAnimationFrame(this.frame);
    for (const root of this.roots.keys()) this.detach(root);
  }
}
