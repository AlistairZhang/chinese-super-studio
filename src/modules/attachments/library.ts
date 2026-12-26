import { App, CachedMetadata, MarkdownView, ReferenceCache, TFile, parseLinktext } from "obsidian";
import { Destinations, Edit, Task, Use, applyEdits, imageNumber, isAttachment, isImage, makePlan, nameOf, parent, retarget, targetFolder } from "./core";

export interface Selection {
  notes: TFile[];
  documents?: boolean;
  previousNote?: string;
  added?: Map<TFile, Set<TFile>>;
}

export interface Plan {
  tasks: Task[];
  skipped: number;
  folder: string;
}

export interface Result {
  copies: number;
  moves: number;
  skipped: number;
  failed: number;
}

function addOwner(owners: Map<string, Set<string>>, path: string, owner: string): void {
  let set = owners.get(path);
  if (!set) owners.set(path, set = new Set());
  set.add(owner);
}

const pause = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

export class Library {
  private readonly copies = new WeakMap<TFile, WeakMap<TFile, TFile>>();

  constructor(private readonly app: App, private readonly getFolder: () => string) {}

  destinations(): Destinations {
    return new Destinations(this.getFolder(), folder =>
      this.app.vault.getFolderByPath(folder)?.children.map(f => f.name) ?? []);
  }

  async checkDestination(path: string): Promise<void> {
    const { vault } = this.app;
    const folder = parent(path);
    if (!vault.getFolderByPath(folder)) {
      if (vault.getAbstractFileByPath(folder)) throw new Error("附件目录与已有文件同名");
      await vault.createFolder(folder);
    }
    if (vault.getAbstractFileByPath(path) || await vault.adapter.exists(path)) {
      throw new Error("目标文件已存在，请重新预览");
    }
  }

  // 使用索引中的文件对象和位置，忽略代码块、网址、标题及恰好同名的文字。
  references(note: TFile, cache = this.app.metadataCache.getFileCache(note)): Map<TFile, ReferenceCache[]> {
    const found = new Map<TFile, ReferenceCache[]>();
    const refs = [...(cache?.embeds ?? []), ...(cache?.links ?? [])]
      .sort((a, b) => a.position.start.offset - b.position.start.offset);
    for (const ref of refs) {
      const link = parseLinktext(ref.link).path;
      if (!isAttachment(link) || /^[a-z][a-z\d+.-]*:|^\/\//i.test(link)) continue;
      const file = this.app.metadataCache.getFirstLinkpathDest(link, note.path);
      if (!file || !isAttachment(file.path)) continue;
      const group = found.get(file) ?? [];
      group.push(ref);
      found.set(file, group);
    }
    return found;
  }

  // 全库的反向引用只用于判断归属，选择范围以外的笔记不会被改写。
  private owners(paths: Set<string>): Map<string, Set<string>> {
    const { metadataCache, vault } = this.app;
    const result = new Map<string, Set<string>>();
    for (const [source, links] of Object.entries(metadataCache.resolvedLinks)) {
      const targets = paths.size < 8 ? paths : Object.keys(links);
      for (const target of targets) {
        if (paths.has(target) && links[target] && vault.getFileByPath(source)) addOwner(result, target, source);
      }
    }
    return result;
  }

  plan({ notes, documents, previousNote, added }: Selection): Plan {
    const folder = this.getFolder();
    const uses: Use[] = [];
    let skipped = 0;
    for (const note of notes) {
      if (note.extension !== "md") continue;
      const cache = this.app.metadataCache.getFileCache(note);
      if (!cache) { skipped++; continue; }
      const properties = this.propertyFiles(note, cache);
      for (const [file, refs] of this.references(note, cache)) {
        if (!documents && !isImage(file.path)) continue;
        if (added && !added.get(file)?.has(note)) continue;
        if (added && parent(file.path) === targetFolder(note.path, folder) && imageNumber(note.path, file.path)) continue;
        if (previousNote && (parent(file.path) !== targetFolder(previousNote, folder) ||
          (isImage(file.path) && !imageNumber(previousNote, file.path)))) continue;
        if (properties.has(file) || refs.some(ref => !retarget(ref.original, "x", "x"))) {
          skipped++;
          continue;
        }
        uses.push({ note: note.path, source: file.path, size: file.stat.size, previousNote });
      }
    }
    if (!uses.length) return { tasks: [], folder, skipped };
    const owners = this.owners(new Set(uses.map(u => u.source)));
    for (const use of uses) addOwner(owners, use.source, use.note);
    const candidates = added ? uses.filter(use => (owners.get(use.source)?.size ?? 0) > 1) : uses;
    const tasks = makePlan(candidates, owners, this.destinations(), folder);
    return { tasks, folder, skipped };
  }

  private propertyFiles(note: TFile, cache: CachedMetadata): Set<TFile> {
    const files = new Set<TFile>();
    for (const ref of cache.frontmatterLinks ?? []) {
      const file = this.app.metadataCache.getFirstLinkpathDest(parseLinktext(ref.link).path, note.path);
      if (file) files.add(file);
    }
    return files;
  }

  private lookup(task: Task) {
    const { vault } = this.app;
    const note = vault.getFileByPath(task.note);
    const source = vault.getFileByPath(task.source);
    if (!note || !source || task.size !== source.stat.size) throw new Error("笔记或附件已变化");
    const refs = this.references(note).get(source);
    if (!refs?.length) throw new Error("原链接已变化");
    return { note, source, refs };
  }

  private edits(refs: ReferenceCache[], dest: string): Edit[] {
    return refs.map(ref => {
      const updated = retarget(ref.original, dest, nameOf(parent(dest)) + "/" + nameOf(dest));
      if (!updated) throw new Error("无法安全改写链接");
      return { original: ref.original, start: ref.position.start.offset, updated };
    });
  }

  private assertSaved(note: TFile, text: string): void {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (view instanceof MarkdownView && view.file === note && view.getMode() === "source" &&
        view.editor.getValue() !== text.replace(/\r\n/g, "\n")) throw new Error("笔记仍在编辑，请保存后重试");
    }
  }

  // 同一笔记再次引用原图时沿用上一次分配的副本。跨会话仅复用字节完全相同的专用图片。
  private async localCopy(note: TFile, source: TFile, linked: Set<TFile>): Promise<TFile | undefined> {
    const folder = targetFolder(note.path, this.getFolder());
    const known = this.copies.get(note)?.get(source);
    const candidates = [...linked].filter(file => file !== source && parent(file.path) === folder &&
      (file === known || (imageNumber(note.path, file.path) && file.extension === source.extension &&
        file.stat.size === source.stat.size)));
    if (!candidates.length) return;
    const owners = this.owners(new Set(candidates.map(f => f.path)));
    const own = candidates.filter(f => owners.get(f.path)?.size === 1 && owners.get(f.path)?.has(note.path));
    if (known && own.includes(known)) return known;
    if (!own.length) return;
    const { vault } = this.app;
    const bytes = new Uint8Array(await vault.readBinary(source));
    for (const file of own) {
      const data = new Uint8Array(await vault.readBinary(file));
      if (data.length === bytes.length && data.every((b, i) => b === bytes[i])) return file;
    }
  }

  // 按笔记一次性重写，避免前一个替换令后续链接的偏移量失效。
  private async copyForNote(tasks: Task[], reuse: boolean): Promise<number> {
    const { vault } = this.app;
    const note = this.lookup(tasks[0]).note;
    const original = await vault.read(note);
    const changes: Edit[] = [];
    const inputs: { source: TFile; dest: string; local?: TFile }[] = [];
    const linked = new Set(this.references(note).keys());
    for (const task of tasks) {
      const { source, refs } = this.lookup(task);
      const local = reuse ? await this.localCopy(note, source, linked) : undefined;
      const dest = local?.path ?? task.dest;
      changes.push(...this.edits(refs, dest));
      inputs.push({ source, dest, local });
    }
    const updated = applyEdits(original, changes);
    this.assertSaved(note, original);
    let stored = this.copies.get(note);
    if (!stored) this.copies.set(note, stored = new WeakMap());
    for (const { source, dest, local } of inputs) {
      if (!local) await this.checkDestination(dest);
      stored.set(source, local ?? await vault.copy(source, dest));
    }
    this.assertSaved(note, original);
    await vault.process(note, text => {
      if (text !== original || note.path !== tasks[0].note) throw new Error("整理时笔记发生变化，保留原件和副本");
      return updated;
    });
    await this.waitForIndex(note, inputs.map(t => t.dest), tasks.map(t => t.source));
    return inputs.filter(t => !t.local).length;
  }

  private async waitForIndex(note: TFile, paths: string[], removed: string[] = []): Promise<void> {
    const { metadataCache } = this.app;
    for (let i = 0; i < 60; i++) {
      const links = metadataCache.resolvedLinks[note.path];
      if (paths.every(path => links?.[path]) && removed.every(path => !links?.[path])) return;
      await pause(50);
    }
    throw new Error("链接索引尚未完成，请稍后重新预览");
  }

  async apply(plan: Plan, active: () => boolean, reuse = false): Promise<Result> {
    const result = { copies: 0, moves: 0, skipped: plan.skipped, failed: 0 };
    const batches = new Map<string, Task[]>();
    const moves: Task[] = [];
    for (const task of plan.tasks) {
      if (task.kind === "move") moves.push(task);
      else {
        const batch = batches.get(task.note) ?? [];
        batch.push(task);
        batches.set(task.note, batch);
      }
    }
    const blocked = new Set<string>();
    const ready = () => active() && plan.folder === this.getFolder();
    for (const batch of batches.values()) {
      if (!ready()) { result.skipped += batch.length; continue; }
      try {
        result.copies += await this.copyForNote(batch, reuse);
      } catch (err) {
        for (const task of batch) blocked.add(task.source);
        result.failed += batch.length;
        console.warn("Chinese Super Studio · 附件复制中断", batch[0].note, err);
      }
    }
    for (const task of moves) {
      if (!ready() || blocked.has(task.source)) { result.skipped++; continue; }
      try {
        const { note, source } = this.lookup(task);
        const { vault, fileManager } = this.app;
        const owners = this.owners(new Set([task.source])).get(task.source);
        // 预览后新增的引用不能跟随原件移动。
        if (!owners?.has(note.path) || owners.size !== 1) { result.skipped++; continue; }
        this.assertSaved(note, await vault.read(note));
        await this.checkDestination(task.dest);
        await fileManager.renameFile(source, task.dest);
        await this.waitForIndex(note, [task.dest]);
        result.moves++;
      } catch (err) {
        result.failed++;
        console.warn("Chinese Super Studio · 附件移动中断", task.source, err);
      }
    }
    return result;
  }
}
