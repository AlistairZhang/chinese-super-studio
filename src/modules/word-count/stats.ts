export interface NoteCount {
  mtime: number;
  size: number;
  words: number;
}

interface Total {
  notes: number;
  words: number;
}

export interface DisplayOptions {
  showNotes: boolean;
  showFolders: boolean;
}

export function isNote(path: string): boolean {
  return /\.md$/i.test(path);
}

export function restoreCounts(raw: unknown): Map<string, NoteCount> {
  const cached = new Map<string, NoteCount>();
  if (!Array.isArray(raw)) return cached;
  for (const row of raw as unknown[]) {
    if (!Array.isArray(row) || row.length !== 4) continue;
    const [path, mtime, size, words] = row as unknown[];
    if (typeof path === "string" && isNote(path) &&
        typeof mtime === "number" && Number.isFinite(mtime) && mtime >= 0 &&
        typeof size === "number" && Number.isSafeInteger(size) && size >= 0 &&
        typeof words === "number" && Number.isSafeInteger(words) && words >= 0) {
      cached.set(path, { mtime, size, words });
    }
  }
  return cached;
}

// 修改一篇笔记只会影响从所在目录到根的各级合计。
export class CountIndex {
  readonly files = new Map<string, NoteCount>();
  private readonly folders = new Map<string, Total>();

  private adjust(path: string, notes: number, words: number): void {
    for (let i = path.lastIndexOf("/"); i > 0; i = path.lastIndexOf("/", i - 1)) {
      const key = path.slice(0, i);
      const total = this.folders.get(key) ?? { notes: 0, words: 0 };
      total.notes += notes;
      total.words += words;
      if (total.notes) this.folders.set(key, total);
      else this.folders.delete(key);
    }
  }

  put(path: string, entry: NoteCount): void {
    if (!isNote(path)) return;
    const old = this.files.get(path);
    this.files.set(path, entry);
    this.adjust(path, old ? 0 : 1, entry.words - (old?.words ?? 0));
  }

  remove(path: string): void {
    const old = this.files.get(path);
    if (!old) return;
    this.files.delete(path);
    this.adjust(path, -1, -old.words);
  }

  clear(): void {
    this.files.clear();
    this.folders.clear();
  }

  label(path: string, folder: boolean, options: DisplayOptions): string | null {
    if (folder) {
      const total = this.folders.get(path);
      return total && options.showFolders ? total.notes + "篇·" + total.words + "字" : null;
    }
    const note = this.files.get(path);
    return note && options.showNotes ? note.words + "字" : null;
  }

  snapshot(): [string, number, number, number][] {
    const rows: [string, number, number, number][] = [];
    for (const [path, { mtime, size, words }] of this.files) {
      // 编辑器中尚未保存的内容不能作为磁盘版本缓存。
      if (mtime >= 0) rows.push([path, mtime, size, words]);
    }
    return rows;
  }
}
