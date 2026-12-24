/*
 * 插入时间模块的纯计算逻辑（不依赖 Obsidian，可单独测试）。
 * 灵感与许可源自 fengsy2007/obsidian-time-marker（MIT）与 Gru80/obsidian-timestamper（MIT）。
 */

export type TimeMenuPosition = "top" | "insert" | "clipboard" | "bottom";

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
