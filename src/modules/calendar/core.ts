import type { Moment } from "moment";

export interface DailyLocation {
  folder: string;
  format: string;
}

/** 用本地日历日递增，避免跨夏令时时出现重复或跳日。周一为一周起点。 */
export function monthDays(month: Moment): Moment[] {
  const first = month.clone().startOf("month").startOf("isoWeek");
  return Array.from({ length: 42 }, (_, i) => first.clone().add(i, "days"));
}

export function diaryPath(location: DailyLocation, date: Moment): string {
  const folder = location.folder.trim().replace(/^\/+|\/+$/g, "");
  const name = date.format(location.format || "YYYY-MM-DD").trim();
  return (folder ? folder + "/" : "") + name + ".md";
}

/** 日历和待办使用相同的日记判定。日期和路径都必须与日记设置完全吻合。 */
export function diaryDate(path: string, location: DailyLocation | null, parse: typeof import("moment")): Moment | null {
  if (!location || !path.endsWith(".md")) return null;
  const folder = location.folder.trim().replace(/^\/+|\/+$/g, "");
  const prefix = folder ? folder + "/" : "";
  if (!path.startsWith(prefix)) return null;
  const date = parse(path.slice(prefix.length, -3), location.format || "YYYY-MM-DD", true);
  return date.isValid() && diaryPath(location, date) === path ? date : null;
}

/** 只计算 Obsidian 识别的空复选框。列表、代码示例和已勾选项不计入待办。 */
export function pendingCount(items: readonly { task?: string }[] | undefined): number {
  return items?.reduce((count, item) => count + Number(item.task === " "), 0) ?? 0;
}

export function dayState(exists: boolean, pending: number): "empty" | "journal" | "pending" {
  return !exists ? "empty" : pending > 0 ? "pending" : "journal";
}

export function dayLabel(day: Moment, exists: boolean, pending: number): string {
  const prefix = day.format("YYYY年M月D日");
  if (!exists) return prefix + "，新建日记";
  return prefix + (pending ? "，有 " + pending + " 项未完成待办" : "，打开日记");
}

export function targetDay(day: Moment, key: string): Moment | null {
  const result = day.clone();
  switch (key) {
    case "ArrowLeft": return result.subtract(1, "day");
    case "ArrowRight": return result.add(1, "day");
    case "ArrowUp": return result.subtract(7, "days");
    case "ArrowDown": return result.add(7, "days");
    case "Home": return result.startOf("isoWeek");
    case "End": return result.endOf("isoWeek").startOf("day");
    case "PageUp": return result.subtract(1, "month");
    case "PageDown": return result.add(1, "month");
    default: return null;
  }
}
