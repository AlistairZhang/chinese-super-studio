import { EditorView } from "@codemirror/view";
import { Component, Editor, MarkdownFileInfo, Notice, TFile } from "obsidian";
import type ChineseSuperStudioPlugin from "../../main";
import { DEFAULT_FOLDER, canEmbed, folderName, isAttachment } from "./core";
import { Library, Plan, Result, Selection } from "./library";
import { AttachmentPreview } from "./preview";

type Job = () => Promise<void>;
type Pending = { added: Set<TFile>; previousNote?: string; timer: number };

export class AttachmentModule extends Component {
  private readonly library: Library;
  private readonly previous = new WeakMap<TFile, Set<TFile>>();
  private readonly newOwners = new WeakMap<TFile, Set<TFile>>();
  private readonly pending = new Map<TFile, Pending>();
  private queue: Promise<void> = Promise.resolve();
  private running = false;
  private preview?: AttachmentPreview;

  constructor(private readonly plugin: ChineseSuperStudioPlugin) {
    super();
    this.library = new Library(plugin.app, () => folderName(plugin.settings.attachments.folder) ?? DEFAULT_FOLDER);
  }

  onload(): void {
    this.running = true;
    const { workspace, vault, metadataCache } = this.plugin.app;
    this.plugin.addCommand({ id: "organize-attachments", name: "整理历史附件", callback: () => this.openPreview() });
    this.register(() => this.plugin.removeCommand("organize-attachments"));
    this.registerEvent(workspace.on("editor-paste", (event, editor, info) =>
      this.receive(event, event.clipboardData, editor, info)));
    this.registerEvent(workspace.on("editor-drop", (event, editor, info) =>
      this.receive(event, event.dataTransfer, editor, info)));
    workspace.onLayoutReady(() => {
      if (!this.running) return;
      // 仅跟踪笔记发生变化后的新增链接，启动或重建索引不会自动整理旧笔记。
      const remember = (file: TFile | null) => {
        if (file?.extension === "md" && !this.previous.has(file) && metadataCache.getFileCache(file)) {
          this.previous.set(file, new Set(this.library.references(file).keys()));
        }
      };
      remember(workspace.getActiveFile());
      this.registerEvent(workspace.on("file-open", remember));
      this.registerEvent(workspace.on("editor-change", (_, info) => remember(info.file)));
      this.registerEvent(vault.on("create", file => {
        if (file instanceof TFile && file.extension === "md") this.previous.set(file, new Set());
      }));
      this.registerEvent(vault.on("modify", file => {
        if (file instanceof TFile) remember(file);
      }));
      this.registerEvent(metadataCache.on("changed", (note, _, cache) => {
        const before = this.previous.get(note);
        if (!before || note.extension !== "md") return;
        const next = new Set(this.library.references(note, cache).keys());
        this.previous.set(note, next);
        for (const file of before) if (!next.has(file)) this.newOwners.get(file)?.delete(note);
        const added = [...next].filter(f => !before.has(f));
        for (const file of added) {
          let owners = this.newOwners.get(file);
          if (!owners) this.newOwners.set(file, owners = new Set());
          owners.add(note);
        }
        if (added.length) this.schedule(note, added);
      }));
      this.registerEvent(vault.on("rename", (file, oldPath) => {
        if (file instanceof TFile && file.extension === "md" && /\.md$/i.test(oldPath)) {
          this.schedule(file, [], oldPath);
        }
      }));
    });
  }

  onunload(): void {
    this.running = false;
    this.preview?.close();
    for (const entry of this.pending.values()) window.clearTimeout(entry.timer);
    this.pending.clear();
  }

  openPreview(): void {
    this.preview?.close();
    const note = this.plugin.app.workspace.getActiveFile();
    this.preview = new AttachmentPreview(this.plugin.app, this.library, note?.extension === "md" ? note : null,
      (selection, plan) => this.enqueue(() => this.organize(selection, plan)));
    this.preview.open();
  }

  private enqueue(job: Job): void {
    this.queue = this.queue.then(async () => { if (this.running) await job(); }).catch((err: unknown) => {
      console.warn("Chinese Super Studio · 附件管理", err);
      new Notice("附件操作未完成。" + (err instanceof Error ? err.message : "请检查文件名和目录。"));
    });
  }

  private schedule(note: TFile, files: TFile[], oldPath?: string): void {
    const entry = this.pending.get(note) ?? { added: new Set<TFile>(), timer: 0 };
    window.clearTimeout(entry.timer);
    entry.previousNote ??= oldPath;
    for (const file of files) entry.added.add(file);
    entry.timer = window.setTimeout(() => {
      this.pending.delete(note);
      this.enqueue(async () => {
        const { vault } = this.plugin.app;
        if (vault.getFileByPath(note.path) !== note) return;
        if (entry.previousNote) await this.organize({ notes: [note], previousNote: entry.previousNote, documents: true });
        if (entry.added.size) {
          // 两篇新笔记先后粘贴同一个旧链接时，一起分配副本和原件，避免第二篇留下旧文件名。
          const added = new Map<TFile, Set<TFile>>();
          const notes = new Set<TFile>();
          for (const file of entry.added) {
            const owners = this.newOwners.get(file);
            if (!owners?.has(note)) continue;
            added.set(file, owners);
            for (const owner of owners) if (vault.getFileByPath(owner.path) === owner) notes.add(owner);
          }
          if (notes.size) await this.organize({ notes: [...notes], added, documents: true });
        }
      });
    }, 500);
    this.pending.set(note, entry);
  }

  private async organize(selection: Selection, expected?: Plan): Promise<void> {
    const plan = this.library.plan(selection);
    if (expected && JSON.stringify(plan) !== JSON.stringify(expected)) {
      new Notice("附件或笔记已变化，请重新预览后再整理。");
      return;
    }
    if (!plan.tasks.length) return;
    const progress = expected ? new Notice("正在整理 " + plan.tasks.length + " 项附件…", 0) : null;
    let result: Result;
    try {
      result = await this.library.apply(plan, () => this.running, !!selection.added);
    } finally {
      progress?.hide();
    }
    if (expected || result.failed || result.skipped) {
      new Notice("附件管理 · 移动 " + result.moves + "，复制 " + result.copies + "，跳过 " +
        result.skipped + "，未完成 " + result.failed + "。" + (result.failed ? "请检查链接后重新预览。" : ""), 7000);
    }
  }

  private receive(event: ClipboardEvent | DragEvent, transfer: DataTransfer | null, editor: Editor, info: MarkdownFileInfo): void {
    const note = info.file;
    if (!note || note.extension !== "md" || event.defaultPrevented || !transfer?.files.length) return;
    const files = Array.from(transfer.files);
    if (!files.every(file => isAttachment(file.name))) return;
    // 从 Obsidian 侧栏拖入的库内链接继续由编辑器解析。
    if (transfer.getData("text/uri-list").startsWith("obsidian://")) return;
    let from = editor.getCursor("from"), to = editor.getCursor("to");
    if ("clientX" in event && event.target instanceof HTMLElement) {
      const offset = EditorView.findFromDOM(event.target)?.posAtCoords({ x: event.clientX, y: event.clientY });
      if (offset != null) from = to = editor.offsetToPos(offset);
    }
    const before = editor.getValue();
    event.preventDefault();
    this.enqueue(async () => {
      const { vault, fileManager } = this.plugin.app;
      const links: string[] = [];
      const destinations = this.library.destinations();
      const failures: string[] = [];
      for (const input of files) {
        try {
          const data = await input.arrayBuffer();
          if (!this.running || vault.getFileByPath(note.path) !== note) throw new Error("笔记已关闭或删除");
          const path = destinations.allocate(note.path, input.name);
          await this.library.checkDestination(path);
          const file = await vault.createBinary(path, data);
          let link = fileManager.generateMarkdownLink(file, note.path);
          if (canEmbed(file.path) && !link.startsWith("!")) link = "!" + link;
          links.push(link);
        } catch (err) {
          console.warn("Chinese Super Studio · 导入失败", input.name, err);
          failures.push(input.name);
        }
      }
      if (failures.length) new Notice("未能导入 " + failures.join("、"));
      if (!links.length) return;
      if (info.file !== note || !this.running) {
        new Notice("笔记已切换，附件已保存，未插入链接。");
        return;
      }
      if (editor.getValue() !== before) from = to = editor.getCursor("to");
      const text = links.join("\n");
      const end = editor.posToOffset(from) + text.length;
      editor.replaceRange(text, from, to);
      editor.setCursor(editor.offsetToPos(end));
    });
  }
}
