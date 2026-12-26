export const DEFAULT_FOLDER = "附件库";
const picture = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i;
const media = /\.(?:pdf|m4a|mp3|ogg|wav|flac|3gp|mkv|mov|mp4|ogv|webm)$/i;
const otherFile = /\.(?:docx?|xlsx?|pptx?|odt|ods|odp|rtf|txt|csv|tsv|epub|bib|tex|mat|dta|sav|zip|7z|rar)$/i;
const forbidden = (char: string) => char.charCodeAt(0) < 32 || /[\\/:*?"<>|#^[\]]/.test(char);

export function folderName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && !Array.from(name).some(forbidden) && !/^\./.test(name) && !/[. ]$/.test(name) &&
    !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) && name.length <= 64 ? name : null;
}

export const isImage = (path: string) => picture.test(path);
export const canEmbed = (path: string) => isImage(path) || media.test(path);
export const isAttachment = (path: string) => canEmbed(path) || otherFile.test(path);
export const parent = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const targetFolder = (note: string, folder: string) => [parent(note), folder].filter(Boolean).join("/");
const key = (path: string) => path.normalize("NFC").toLowerCase();
const stem = (name: string) => name.slice(0, name.lastIndexOf("."));
const extension = (name: string) => name.slice(name.lastIndexOf("."));

// 每段连续的禁用字符只替换为一个连字符，保持已有附件的命名规则。
function safeName(name: string): string {
  let result = "";
  let invalid = false;
  for (const char of name) {
    if (forbidden(char)) {
      if (!invalid) result += "-";
      invalid = true;
    } else {
      result += char;
      invalid = false;
    }
  }
  return result.replace(/^\.+/, "-");
}

const notePrefix = (note: string) => safeName(stem(nameOf(note))) + "-";

export function imageNumber(note: string, path: string): number | null {
  if (!isImage(path)) return null;
  const prefix = key(notePrefix(note));
  const base = key(stem(nameOf(path)));
  if (!base.startsWith(prefix)) return null;
  const digits = base.slice(prefix.length);
  return /^\d{3,}$/.test(digits) && Number.isSafeInteger(+digits) && +digits > 0 ? +digits : null;
}

// 一次操作只读取一次目标目录。保留尚未落盘的文件名，避免批量操作相互覆盖。
export class Destinations {
  private readonly occupied = new Map<string, Set<string>>();
  private readonly serials = new Map<string, Set<number>>();

  private readonly folder: string;
  private readonly children: (folder: string) => string[];

  constructor(folder: string, children: (folder: string) => string[]) {
    this.folder = folder;
    this.children = children;
  }

  allocate(note: string, original: string, preferred?: number | null): string {
    const path = targetFolder(note, this.folder);
    let files = this.occupied.get(key(path));
    if (!files) {
      files = new Set(this.children(path).map(key));
      this.occupied.set(key(path), files);
    }
    const ext = extension(original);
    let name = safeName(nameOf(original));
    if (isImage(original)) {
      const prefix = notePrefix(note);
      const id = key(path + "/" + prefix);
      let numbers = this.serials.get(id);
      if (!numbers) {
        numbers = new Set<number>();
        for (const file of files) {
          const n = imageNumber(note, file);
          if (n) numbers.add(n);
        }
        this.serials.set(id, numbers);
      }
      let next = preferred || 0;
      if (!next || numbers.has(next)) {
        next = 1;
        for (const n of numbers) if (n >= next) next = n + 1;
      }
      if (!Number.isSafeInteger(next)) throw new Error("图片序号超出范围");
      numbers.add(next);
      name = prefix + String(next).padStart(3, "0") + ext;
    } else {
      const base = stem(name);
      for (let i = 2; files.has(key(name)); i++) name = base + " (" + i + ")" + ext;
    }
    files.add(key(name));
    return path + "/" + name;
  }
}

export interface Use {
  note: string;
  source: string;
  size: number;
  previousNote?: string;
}

export interface Task extends Use {
  kind: "copy" | "move";
  dest: string;
}

// 只有全部引用都参与本次操作时，才让其中一篇接收原件。先生成其他副本，再动原件。
export function makePlan(uses: Use[], owners: Map<string, Set<string>>, destinations: Destinations, folder: string): Task[] {
  const groups = new Map<string, Map<string, Use>>();
  for (const use of uses) {
    let group = groups.get(use.source);
    if (!group) {
      group = new Map<string, Use>();
      groups.set(use.source, group);
    }
    group.set(use.note, use);
  }
  const home = (use: Use) => parent(use.source) === targetFolder(use.note, folder) &&
    (!isImage(use.source) || imageNumber(use.note, use.source) !== null);
  const primary = new Map<string, string>();
  for (const [source, group] of groups) {
    const all = owners.get(source);
    if (!all?.size || [...all].some(owner => !group.has(owner))) continue;
    const same = [...group.values()].find(home);
    primary.set(source, same?.note ?? [...group.keys()].sort()[0]);
  }
  const result: Task[] = [];
  for (const use of uses) {
    if (!groups.get(use.source)?.delete(use.note)) continue;
    const keepsOriginal = primary.get(use.source) === use.note;
    if (keepsOriginal && home(use)) continue;
    const preferred = use.previousNote ? imageNumber(use.previousNote, use.source) : null;
    const dest = destinations.allocate(use.note, use.source, preferred);
    if (key(dest) === key(use.source)) continue;
    result.push({ ...use, kind: keepsOriginal ? "move" : "copy", dest });
  }
  return result;
}

export interface Edit {
  start: number;
  original: string;
  updated: string;
}

// 只改 Obsidian 索引给出的链接目标，保留缩放、别名、页码、说明和 Markdown 标题。
export function retarget(original: string, wikiPath: string, markdownPath: string): string | null {
  const wiki = /^(!?\[\[)([^|#\]]+)((?:[#|].*)?\]\])$/s.exec(original);
  if (wiki) {
    const escape = wiki[2].endsWith("\\") && wiki[3].startsWith("|") ? "\\" : "";
    return wiki[1] + wikiPath + escape + wiki[3];
  }
  const md = /^(!?\[.*?\]\(\s*)(<[^>]+>|(?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))+)(\s*(?:["'].*["'])?\s*\))$/s.exec(original);
  if (!md) return null;
  const angle = md[2].startsWith("<");
  const path = angle ? md[2].slice(1, -1) : md[2];
  const suffix = path.includes("#") ? path.slice(path.indexOf("#")) : "";
  const url = markdownPath.split("/").map(part => encodeURIComponent(part)
    .replace(/\(/g, "%28").replace(/\)/g, "%29")).join("/") + suffix;
  return md[1] + (angle ? "<" + url + ">" : url) + md[3];
}

export function applyEdits(text: string, changes: Edit[]): string {
  let end = text.length;
  const out: string[] = [];
  for (const { start, original, updated } of [...changes].sort((a, b) => b.start - a.start)) {
    if (start < 0 || start + original.length > end || !text.startsWith(original, start)) {
      throw new Error("笔记内容已变化，请重新预览");
    }
    out.push(text.slice(start + original.length, end), updated);
    end = start;
  }
  out.push(text.slice(0, end));
  return out.reverse().join("");
}

export function sizeLabel(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1024 ** 3) return (bytes / 1024 ** 2).toFixed(1) + " MB";
  return (bytes / 1024 ** 3).toFixed(2) + " GB";
}
