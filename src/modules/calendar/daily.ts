import { App, Modal, Notice, Setting, TFile, moment as obsidianMoment, normalizePath } from "obsidian";
import type { Moment } from "moment";
import { DailyLocation, diaryPath } from "./core";

// 保留宿主提供的 Moment.js 调用签名，兼容启用了模块互操作的构建。
export const moment = obsidianMoment as typeof obsidianMoment & typeof import("moment");

// 日记核心插件暂无公开的任意日期入口。把可选的接口封装在此处，
// 交给核心插件处理模板、子目录和文件名，不自行写入其他目录。
interface DailyNotes {
  options?: { folder?: string; format?: string };
  getFormat?(): string;
  getDailyNote?(date: Moment): Promise<TFile | null | undefined>;
}

function activeDailyNotes(app: App): DailyNotes | null {
  const { internalPlugins } = app as App & {
    internalPlugins?: { plugins?: { "daily-notes"?: { enabled?: boolean; instance?: DailyNotes } } };
  };
  const daily = internalPlugins?.plugins?.["daily-notes"];
  return daily?.enabled ? daily.instance ?? null : null;
}

export function dailyLocation(app: App): DailyLocation | null {
  const daily = activeDailyNotes(app);
  if (!daily) return null;
  const folder = daily.options?.folder || app.fileManager.getNewFileParent("").path;
  return { folder: normalizePath(folder), format: daily.getFormat?.() || daily.options?.format || "YYYY-MM-DD" };
}

export class ConfirmDiary extends Modal {
  private confirmed = false;

  constructor(app: App, private readonly path: string, private readonly resolve: (ok: boolean) => void) {
    super(app);
  }

  onOpen(): void {
    this.setTitle("新建日记");
    this.contentEl.createEl("p", { text: "是否创建「" + this.path + "」？" });
    new Setting(this.contentEl)
      .addButton((b) => b.setButtonText("取消").onClick(() => this.close()))
      .addButton((b) => b.setButtonText("新建并打开").setCta().onClick(() => {
        this.confirmed = true;
        this.close();
      }));
  }

  onClose(): void {
    this.contentEl.empty();
    this.resolve(this.confirmed);
  }
}

export async function findOrCreateDiary(
  app: App,
  date: Moment,
  expectedPath: string,
  confirm: () => Promise<boolean>,
): Promise<TFile | null> {
  const existing = app.vault.getFileByPath(expectedPath);
  if (existing) return existing;
  if (!await confirm()) return null;
  // 确认期间设置可能改变，文件也可能已由其他窗格创建。
  const daily = activeDailyNotes(app);
  const location = dailyLocation(app);
  if (!daily?.getDailyNote || !location || diaryPath(location, date) !== expectedPath) {
    new Notice("日记设置已变化或暂不可用，请检查「日记」核心插件后重试。");
    return null;
  }
  const file = app.vault.getFileByPath(expectedPath) ?? await daily.getDailyNote(date.clone());
  return file ?? null;
}
