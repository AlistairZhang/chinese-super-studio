export interface Countdown {
  id: string;
  title: string;
  date: string;
}

export type CountdownChange =
  | { type: "add"; title: string; date: string }
  | { type: "edit"; id: string; title: string; date: string }
  | { type: "delete"; id: string };

export function localDay(now = new Date()): string {
  return [String(now.getFullYear()).padStart(4, "0"),
    String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

// 先取本地的年月日，再用统一的零点计算日序。切换夏令时不会多算或少算一天。
function dayNumber(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000")) return NaN;
  const time = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) return NaN;
  return time / 86400000;
}

export function daysLeft(date: string, today = localDay()): number {
  return dayNumber(date) - dayNumber(today);
}

export function dayText(days: number): string {
  if (days === 0) return "今天";
  return days > 0 ? days + " 天" : "已过 " + -days + " 天";
}

export function urgency(days: number): "past" | "urgent" | "soon" | "later" {
  if (days < 0) return "past";
  if (days <= 14) return "urgent";
  return days <= 30 ? "soon" : "later";
}

export function readCountdowns(value: unknown): Countdown[] {
  if (!Array.isArray(value)) return [];
  const items: Countdown[] = [];
  const ids = new Set<string>();
  for (const raw of value as unknown[]) {
    if (!raw || typeof raw !== "object") continue;
    const { id, title, date } = raw as Partial<Countdown>;
    if (typeof id !== "string" || !id || ids.has(id) ||
      typeof title !== "string" || !title.trim() ||
      typeof date !== "string" || !Number.isFinite(dayNumber(date))) continue;
    items.push({ id, title: title.trim(), date });
    ids.add(id);
  }
  return items;
}

/** 今天和即将到期的事项在前。已过期的按最近到期的排在前面。 */
export function countdownRows(items: readonly Countdown[], today = localDay()) {
  const start = dayNumber(today);
  return items.map(item => ({ item, days: dayNumber(item.date) - start })).sort((a, b) => {
    if (a.days < 0 && b.days < 0) return b.days - a.days;
    if (a.days < 0 || b.days < 0) return a.days < 0 ? 1 : -1;
    return a.days - b.days;
  });
}

/** 编辑和删除按稳定 ID 定位，允许同名、同日，显示顺序不影响操作。 */
export function changeCountdown(items: readonly Countdown[], change: CountdownChange): Countdown[] {
  if (change.type !== "add" && !items.some(item => item.id === change.id)) {
    throw new Error("这条倒计时已被删除。");
  }
  if (change.type === "delete") return items.filter(item => item.id !== change.id);
  const title = change.title.trim();
  if (!title) throw new Error("请输入事项名称。");
  if (!Number.isFinite(dayNumber(change.date))) throw new Error("请选择有效的截止日期。");
  const id = change.type === "add" ? crypto.randomUUID() : change.id;
  const entry = { id, title, date: change.date };
  if (change.type === "add") return [...items, entry];
  return items.map(item => item.id === id ? entry : item);
}
