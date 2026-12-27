import { App, Component, Keymap, Notice, TFile } from "obsidian";
import { isNoteClick, NoteTabOpener } from "./core";

export class NoteTabsModule extends Component {
  private readonly opener = new NoteTabOpener();
  private readonly explorers = new Map<HTMLElement, Component>();
  private running = false;

  constructor(private readonly app: App) {
    super();
  }

  onload(): void {
    this.running = true;
    const { workspace } = this.app;
    workspace.onLayoutReady(() => {
      if (!this.running) return;
      this.registerEvent(workspace.on("layout-change", () => this.attach()));
      this.registerEvent(workspace.on("active-leaf-change", () => this.attach()));
      this.attach();
    });
  }

  // 只在文件列表中捕获点击。正文链接、搜索、拖放等仍由 Obsidian 处理。
  private attach(): void {
    const roots = new Set(this.app.workspace.getLeavesOfType("file-explorer")
      .map(leaf => leaf.view.containerEl));
    for (const [root, listener] of this.explorers) {
      if (!roots.has(root)) {
        this.removeChild(listener);
        this.explorers.delete(root);
      }
    }
    for (const root of roots) {
      if (this.explorers.has(root)) continue;
      const listener = this.addChild(new Component());
      listener.registerDomEvent(root, "click", event => this.click(event), { capture: true });
      this.explorers.set(root, listener);
    }
  }

  private click(event: MouseEvent): void {
    if (!isNoteClick(event, Keymap.isModEvent(event))) return;
    const target = event.target as Element | null;
    const row = target?.closest?.<HTMLElement>(".nav-file-title[data-path]");
    if (!row || target?.closest("button, a, input, textarea, [contenteditable=true]") ||
        row.querySelector("[contenteditable=true]")) return;
    const path = row.dataset.path;
    if (!path || !/\.md$/i.test(path)) return;
    const file = this.app.vault.getFileByPath(path);
    if (!file) return;
    event.preventDefault();
    event.stopPropagation();
    void this.open(file).catch(error => {
      console.error("[Chinese Super Studio] 无法打开笔记", error);
      new Notice("无法打开笔记，请确认文件仍然存在。");
    });
  }

  open(file: TFile): Promise<void> {
    return this.opener.open(this.app.workspace, file);
  }

  onunload(): void {
    this.running = false;
    this.explorers.clear();
  }
}
