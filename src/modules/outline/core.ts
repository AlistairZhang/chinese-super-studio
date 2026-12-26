/*
 * 浮动目录的纯计算逻辑（不依赖 Obsidian，可单独测试）。
 * 移植自 lzjin426/obsidian-feishu-outline（MIT 许可，Copyright (c) 2026 Fullstop）。
 */

export type TitleOverflow = "ellipsis" | "wrap";

/** 未设置或配置无效时沿用单行省略。 */
export function normalizeTitleOverflow(value: unknown): TitleOverflow {
  return value === "wrap" ? "wrap" : "ellipsis";
}

export interface HeadingLike {
  heading?: unknown;
  level?: unknown;
  position?: { start?: { line?: unknown } };
}

export interface OutlineEntry {
  text: string;
  line: number;
  level: number;
  depth: number;
}

interface ValidHeading {
  heading: string;
  level: number;
  position: { start: { line: number } };
}

function isValidHeading(h: HeadingLike): h is ValidHeading {
  const line = h.position?.start?.line;
  return typeof h.heading === "string" &&
    Number.isInteger(h.level) && (h.level as number) >= 1 && (h.level as number) <= 6 &&
    Number.isInteger(line) && (line as number) >= 0;
}

/** 以源文件行号作为标题身份：两个标题可能文字完全相同。 */
export function outlineEntries(headings: HeadingLike[] | undefined | null, source?: string | null): OutlineEntry[] {
  const lines = typeof source === "string" ? source.split("\n") : null;
  const valid = (headings || []).filter(isValidHeading)
    .slice().sort((a, b) => a.position.start.line - b.position.start.line);
  const parents: number[] = [];
  return valid.map((h) => {
    while (parents.length && parents[parents.length - 1] >= h.level) parents.pop();
    const line = h.position.start.line;
    // 其他插件可能把缓存中的标题当作 Markdown 规范化，从而删掉 LaTeX 中的下划线。
    // 因此沿用缓存的位置，但从正文原文读取标题文字。
    const raw = lines?.[line];
    const atx = raw?.match(/^ {0,3}#{1,6}(?:[\t ]+|$)(.*)$/);
    const setext = raw !== undefined && /^ {0,3}(?:=+|-+)[\t ]*$/.test(lines?.[line + 1] || "");
    const text = atx ? atx[1].replace(/[\t ]+#+[\t ]*$/, "").trim()
      : setext && raw !== undefined ? raw.trim() : h.heading;
    const entry: OutlineEntry = { text, line, level: h.level, depth: parents.length };
    parents.push(h.level);
    return entry;
  });
}

export function activeHeadingIndex(entries: OutlineEntry[], line: number): number {
  if (!entries.length || !Number.isFinite(line)) return -1;
  let lo = 0, hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    // 像素取整可能在跳到第 96 行后报告 95.998。
    if (entries[mid].line <= line + 0.005) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
}

export function outlineSignature(path: string, entries: OutlineEntry[]): string {
  return JSON.stringify([path, entries.map((h) => [h.line, h.level, h.text])]);
}

/** 只让出现有居中页面无法提供的那部分空间。 */
export function outlineInset(edge: number, bodyLeft: number, padding: number): number {
  return Math.max(0, Math.min(2 * (edge - bodyLeft), edge - padding));
}

export function outlinePanelWidth(preferredWidth: number, gutter: number): number {
  // 缩进和行内边距之后，仍为标题文字保留足够宽度。
  return Math.min(preferredWidth, Math.max(220, Math.floor(gutter)));
}
