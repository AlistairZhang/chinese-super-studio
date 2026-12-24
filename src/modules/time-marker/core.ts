/*
 * 插入时间模块的纯计算逻辑（不依赖 Obsidian，可单独测试）。
 * 灵感与许可源自 fengsy2007/obsidian-time-marker（MIT）与 Gru80/obsidian-timestamper（MIT）。
 */

export type TimeMenuPosition = "top" | "insert" | "clipboard" | "bottom";

export const DEFAULT_TIME_COLOR = "#ff0000";

export interface TimePreset {
  id: "date" | "datetime";
  label: string;
  icon: "calendar" | "clock";
  format: (date: Date) => string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 格式化为「2026年12月24日」。 */
export function formatDateOnly(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}年${month}月${day}日`;
}

/** 格式化为「2026年12月24日23:00」。 */
export function formatDateTimeMinute(date: Date = new Date()): string {
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${formatDateOnly(date)}${hours}:${minutes}`;
}

/** 校验并规范化 6 位十六进制颜色，无效时回退到默认红色 #ff0000。 */
export function normalizeHexColor(value: unknown, fallback: string = DEFAULT_TIME_COLOR): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

/** 按设置决定是否使用 <font color="..."> 包裹时间文本。 */
export function wrapWithColor(text: string, enableColor: boolean, color: string): string {
  if (!enableColor) return text;
  const safeColor = normalizeHexColor(color);
  return `<font color="${safeColor}">${text}</font>`;
}

export interface TimestampFormatOptions {
  enableColor: boolean;
  color: string;
  addNewlineAfter: boolean;
}

/** 生成最终写入编辑器的时间文本（含可选颜色标签与末尾自动换行）。 */
export function buildTimestampOutput(rawText: string, options: TimestampFormatOptions): string {
  const colored = wrapWithColor(rawText, options.enableColor, options.color);
  return options.addNewlineAfter ? `${colored}\n` : colored;
}

export const TIME_PRESETS: readonly TimePreset[] = [
  {
    id: "date",
    label: "日期",
    icon: "calendar",
    format: formatDateOnly,
  },
  {
    id: "datetime",
    label: "日期与时间",
    icon: "clock",
    format: formatDateTimeMinute,
  },
];

export const VALID_MENU_POSITIONS: readonly TimeMenuPosition[] = [
  "top",
  "insert",
  "clipboard",
  "bottom",
];

export function normalizeMenuPosition(value: unknown, fallback: TimeMenuPosition = "top"): TimeMenuPosition {
  return typeof value === "string" && (VALID_MENU_POSITIONS as readonly string[]).includes(value)
    ? (value as TimeMenuPosition)
    : fallback;
}

export interface MenuPositionTarget {
  sections?: string[];
  items?: unknown[];
}

export interface MenuItemTarget {
  setSection(section: string): unknown;
}

export const TOP_SECTION_ID = "cs-time-marker-top";

/**
 * 按用户选择的位置把菜单项放到对应区域：
 * - top：置顶到右键菜单最上方（兼容未来版本变化，若无内部数组则退回到 selection 分组）
 * - insert / clipboard：使用 Obsidian 官方分组
 * - bottom：保持默认（菜单最底部）
 */
export function applyMenuPosition(
  menu: MenuPositionTarget,
  item: MenuItemTarget,
  position: TimeMenuPosition,
): void {
  if (position === "bottom") return;

  if (position === "insert" || position === "clipboard") {
    item.setSection(position);
    return;
  }

  // position === "top"
  if (Array.isArray(menu.sections)) {
    item.setSection(TOP_SECTION_ID);
    const sectionIdx = menu.sections.indexOf(TOP_SECTION_ID);
    if (sectionIdx > 0) menu.sections.splice(sectionIdx, 1);
    if (sectionIdx !== 0) menu.sections.unshift(TOP_SECTION_ID);
  } else {
    item.setSection("selection");
  }

  if (Array.isArray(menu.items)) {
    const itemIdx = menu.items.indexOf(item);
    if (itemIdx > 0) {
      menu.items.splice(itemIdx, 1);
      menu.items.unshift(item);
    }
  }
}
