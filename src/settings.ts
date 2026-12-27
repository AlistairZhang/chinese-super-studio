import { App, PluginSettingTab, SettingDefinitionItem } from "obsidian";
import { DEFAULT_FOLDER, folderName } from "./modules/attachments/core";
import { Countdown, readCountdowns } from "./modules/countdown/core";
import type ChineseSuperStudioPlugin from "./main";
import type { DisplayOptions } from "./modules/word-count/stats";
import { TitleOverflow, normalizeTitleOverflow } from "./modules/outline/core";
import {
  DEFAULT_TIME_COLOR,
  TimeMenuPosition,
  normalizeHexColor,
  normalizeMenuPosition,
} from "./modules/time-marker/core";

export interface OutlineSettings {
  /** 左侧栏最大宽度（像素），同时不超过窗格宽度的 38%。 */
  maxWidth: number;
  /** 目录标题和笔记名超出可用宽度时的显示方式。 */
  titleOverflow: TitleOverflow;
  /** 是否在目录顶部显示笔记名。 */
  showTitle: boolean;
  showTasks: boolean;
  showCountdown: boolean;
  countdowns: Countdown[];
  showCalendar: boolean;
  confirmNewDiary: boolean;
}

export interface TimeMarkerSettings {
  /** 「插入时间」在编辑器右键菜单中的位置。 */
  menuPosition: TimeMenuPosition;
  /** 是否使用 <font color="..."> 为插入的时间添加文字颜色。 */
  enableColor: boolean;
  /** 时间文字的十六进制颜色（默认 #ff0000）。 */
  color: string;
  /** 插入时间后是否自动添加一个换行符，方便继续书写。 */
  addNewlineAfter: boolean;
}

export interface ModuleToggles {
  noteTabs: boolean;
  wordCount: boolean;
  attachments: boolean;
  outline: boolean;
  timeMarker: boolean;
  plainEmail: boolean;
}

export type ModuleId = keyof ModuleToggles;

export interface StudioSettings {
  modules: ModuleToggles;
  wordCount: DisplayOptions;
  attachments: { folder: string };
  outline: OutlineSettings;
  timeMarker: TimeMarkerSettings;
}

export const DEFAULT_SETTINGS: StudioSettings = {
  wordCount: { showNotes: true, showFolders: true },
  attachments: { folder: DEFAULT_FOLDER },
  modules: {
    noteTabs: false,
    wordCount: false,
    attachments: false,
    outline: true,
    timeMarker: true,
    plainEmail: true,
  },
  outline: {
    maxWidth: 300,
    titleOverflow: "ellipsis",
    showTitle: true,
    showTasks: true,
    showCountdown: true,
    countdowns: [],
    showCalendar: true,
    confirmNewDiary: true,
  },
  timeMarker: {
    menuPosition: "top",
    enableColor: true,
    color: DEFAULT_TIME_COLOR,
    addNewlineAfter: true,
  },
};

const TIME_MENU_POSITION_LABELS: Record<TimeMenuPosition, string> = {
  top: "菜单最顶部（第一项）",
  insert: "「插入」分组附近",
  clipboard: "「剪切／复制／粘贴」分组附近",
  bottom: "菜单最底部",
};

/** 按默认值深度合并已保存的设置，保证新增设置项在旧数据上也有默认值。 */
export function mergeSettings(saved: unknown): StudioSettings {
  const data = (saved && typeof saved === "object" ? saved : {}) as Partial<StudioSettings>;
  const savedTimeMarker = data.timeMarker as Partial<TimeMarkerSettings> | undefined;
  return {
    attachments: { folder: folderName(data.attachments?.folder) ?? DEFAULT_FOLDER },
    wordCount: {
      showNotes: data.wordCount?.showNotes !== false,
      showFolders: data.wordCount?.showFolders !== false,
    },
    modules: { ...DEFAULT_SETTINGS.modules, ...(data.modules ?? {}) },
    outline: {
      ...DEFAULT_SETTINGS.outline,
      ...(data.outline ?? {}),
      showTasks: data.outline?.showTasks !== false,
      showCountdown: data.outline?.showCountdown !== false,
      countdowns: readCountdowns(data.outline?.countdowns),
      titleOverflow: normalizeTitleOverflow(data.outline?.titleOverflow),
    },
    timeMarker: {
      menuPosition: normalizeMenuPosition(
        savedTimeMarker?.menuPosition,
        DEFAULT_SETTINGS.timeMarker.menuPosition,
      ),
      enableColor:
        typeof savedTimeMarker?.enableColor === "boolean"
          ? savedTimeMarker.enableColor
          : DEFAULT_SETTINGS.timeMarker.enableColor,
      color: normalizeHexColor(
        savedTimeMarker?.color,
        DEFAULT_SETTINGS.timeMarker.color,
      ),
      addNewlineAfter:
        typeof savedTimeMarker?.addNewlineAfter === "boolean"
          ? savedTimeMarker.addNewlineAfter
          : DEFAULT_SETTINGS.timeMarker.addNewlineAfter,
    },
  };
}

export class StudioSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: ChineseSuperStudioPlugin) {
    super(app, plugin);
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        type: "group",
        id: "outline",
        heading: "笔记左侧栏",
        items: [
          {
            name: "启用笔记左侧栏",
            desc: "在笔记左侧显示文档目录、待办事项、倒计时和日记日历。点击目录标题可跳转到对应章节，滚动时自动高亮当前章节。",
            control: {
              type: "toggle",
              key: "modules.outline",
              defaultValue: DEFAULT_SETTINGS.modules.outline,
            },
          },
          {
            name: "左侧栏最大宽度",
            desc: "左侧栏的最大宽度（像素），不超过文档窗格宽度的 38%。左侧留白不足时，正文会自动右移让出空间。",
            visible: () => this.plugin.settings.modules.outline,
            control: {
              type: "slider",
              key: "outline.maxWidth",
              min: 160,
              max: 400,
              step: 10,
              defaultValue: DEFAULT_SETTINGS.outline.maxWidth,
            },
          },
          {
            name: "长标题显示方式",
            desc: "适用于目录中的各级标题和顶部的笔记名。",
            visible: () => this.plugin.settings.modules.outline,
            control: {
              type: "dropdown",
              key: "outline.titleOverflow",
              options: {
                ellipsis: "单行省略（…）",
                wrap: "换行显示完整标题",
              },
              defaultValue: DEFAULT_SETTINGS.outline.titleOverflow,
            },
          },
          {
            name: "显示笔记名",
            desc: "在目录顶部显示当前笔记的文件名。",
            visible: () => this.plugin.settings.modules.outline,
            control: {
              type: "toggle",
              key: "outline.showTitle",
              defaultValue: DEFAULT_SETTINGS.outline.showTitle,
            },
          },
          {
            name: "显示待办事项",
            desc: "汇总库内未勾选的待办。日记日期就是截止日，普通笔记不设日期。勾选会更新原文，点击文字可跳转到对应行。",
            visible: () => this.plugin.settings.modules.outline,
            control: {
              type: "toggle",
              key: "outline.showTasks",
              defaultValue: DEFAULT_SETTINGS.outline.showTasks,
            },
          },
          {
            name: "显示倒计时",
            desc: "在日历上方显示本库的倒计时。点击加号添加，点击事项编辑或删除。隐藏后仍保留所有事项。",
            visible: () => this.plugin.settings.modules.outline,
            control: {
              type: "toggle",
              key: "outline.showCountdown",
              defaultValue: DEFAULT_SETTINGS.outline.showCountdown,
            },
          },
          {
            name: "显示日记日历",
            desc: "在目录下方显示月历。淡绿色表示已有日记，淡红色表示日记里还有未完成的待办。请启用「日记」核心插件。",
            visible: () => this.plugin.settings.modules.outline,
            control: {
              type: "toggle",
              key: "outline.showCalendar",
              defaultValue: DEFAULT_SETTINGS.outline.showCalendar,
            },
          },
          {
            name: "新建日记前确认",
            desc: "关闭后，点击没有日记的日期会直接新建并打开日记。",
            visible: () => this.plugin.settings.modules.outline && this.plugin.settings.outline.showCalendar,
            control: {
              type: "toggle",
              key: "outline.confirmNewDiary",
              defaultValue: DEFAULT_SETTINGS.outline.confirmNewDiary,
            },
          },
        ],
      },
      {
        type: "group",
        id: "note-tabs",
        heading: "标签页",
        items: [
          {
            name: "在新标签页打开笔记",
            desc: "点击文件列表中的笔记或日历中的日期时，保留当前笔记。已打开的笔记会直接切换到原标签页。当前标签页空白时优先使用它。",
            control: { type: "toggle", key: "modules.noteTabs", defaultValue: DEFAULT_SETTINGS.modules.noteTabs },
          },
        ],
      },
      {
        type: "group",
        id: "time-marker",
        heading: "插入时间",
        items: [
          {
            name: "启用右键插入时间",
            desc: "在编辑器右键菜单中显示「插入时间」，展开二级菜单后可在光标处插入当前日期（如 2026年12月24日）或日期与时间（如 2026年12月24日23:00）。",
            control: {
              type: "toggle",
              key: "modules.timeMarker",
              defaultValue: DEFAULT_SETTINGS.modules.timeMarker,
            },
          },
          {
            name: "右键菜单位置",
            desc: "调整「插入时间」在编辑器右键菜单中的显示位置，修改后立即生效。",
            visible: () => this.plugin.settings.modules.timeMarker,
            control: {
              type: "dropdown",
              key: "timeMarker.menuPosition",
              options: TIME_MENU_POSITION_LABELS,
              defaultValue: DEFAULT_SETTINGS.timeMarker.menuPosition,
            },
          },
          {
            name: "为时间添加文字颜色",
            desc: '开启后使用 <font color="..."> 标签包裹插入的时间，方便在正文中醒目标记。',
            visible: () => this.plugin.settings.modules.timeMarker,
            control: {
              type: "toggle",
              key: "timeMarker.enableColor",
              defaultValue: DEFAULT_SETTINGS.timeMarker.enableColor,
            },
          },
          {
            name: "文字颜色",
            desc: "设置插入时间的文字颜色（默认红色 #ff0000）。",
            visible: () =>
              this.plugin.settings.modules.timeMarker &&
              this.plugin.settings.timeMarker.enableColor,
            control: {
              type: "color",
              key: "timeMarker.color",
              defaultValue: DEFAULT_SETTINGS.timeMarker.color,
            },
          },
          {
            name: "插入后自动换行",
            desc: "在插入的时间后面自动添加一个换行符，光标移至下一行，方便直接继续书写。",
            visible: () => this.plugin.settings.modules.timeMarker,
            control: {
              type: "toggle",
              key: "timeMarker.addNewlineAfter",
              defaultValue: DEFAULT_SETTINGS.timeMarker.addNewlineAfter,
            },
          },
        ],
      },
      {
        type: "group",
        id: "word-count",
        heading: "字数统计",
        items: [
          {
            name: "启用字数统计",
            desc: "在文件列表右侧显示字数。只统计 Markdown 笔记，按中英文混排估算，在本机缓存结果。",
            control: { type: "toggle", key: "modules.wordCount", defaultValue: DEFAULT_SETTINGS.modules.wordCount },
          },
          {
            name: "显示文档字数",
            desc: "例如 2100字。",
            visible: () => this.plugin.settings.modules.wordCount,
            control: { type: "toggle", key: "wordCount.showNotes", defaultValue: DEFAULT_SETTINGS.wordCount.showNotes },
          },
          {
            name: "显示文件夹统计",
            desc: "包含子文件夹中的笔记，例如 4篇·12680字。没有笔记的文件夹不显示统计。",
            visible: () => this.plugin.settings.modules.wordCount,
            control: { type: "toggle", key: "wordCount.showFolders", defaultValue: DEFAULT_SETTINGS.wordCount.showFolders },
          },
          {
            name: "重新统计全部文档",
            visible: () => this.plugin.settings.modules.wordCount,
            render: setting => {
              setting.addButton(b => b.setButtonText("重新统计").onClick(() => this.plugin.recountNotes()));
            },
          },
        ],
      },
      {
        type: "group",
        id: "attachments",
        heading: "附件管理",
        items: [
          {
            name: "启用附件管理",
            desc: "粘贴或拖入图片时按「笔记名-001」编号。图片随笔记改名或移动，多篇笔记共用的附件各存一份。",
            control: { type: "toggle", key: "modules.attachments", defaultValue: DEFAULT_SETTINGS.modules.attachments },
          },
          {
            name: "附件目录名",
            desc: "同一目录的笔记共用一个子文件夹。第一次添加附件时创建。",
            visible: () => this.plugin.settings.modules.attachments,
            control: { type: "text", key: "attachments.folder", placeholder: DEFAULT_FOLDER, defaultValue: DEFAULT_FOLDER },
          },
          {
            name: "整理历史附件",
            desc: "可选当前笔记、当前文件夹或整个库。确认预览后才会移动或复制文件。",
            visible: () => this.plugin.settings.modules.attachments,
            render: setting => {
              setting.addButton(b => b.setButtonText("预览整理").onClick(() => this.plugin.openAttachmentPreview()));
            },
          },
        ],
      },
      {
        type: "group",
        id: "plain-email",
        heading: "邮箱地址",
        items: [
          {
            name: "邮箱地址仅显示为文本",
            desc: "邮箱地址和邮件链接可以选中和复制。即使按住 Command 或 Ctrl 点击，也不会打开邮件应用。笔记原文保持不变。",
            control: {
              type: "toggle",
              key: "modules.plainEmail",
              defaultValue: DEFAULT_SETTINGS.modules.plainEmail,
            },
          },
        ],
      },
    ];
  }

  getControlValue(key: string): unknown {
    switch (key) {
      case "modules.noteTabs":
        return this.plugin.settings.modules.noteTabs;
      case "modules.wordCount":
        return this.plugin.settings.modules.wordCount;
      case "wordCount.showNotes":
        return this.plugin.settings.wordCount.showNotes;
      case "wordCount.showFolders":
        return this.plugin.settings.wordCount.showFolders;
      case "modules.attachments":
        return this.plugin.settings.modules.attachments;
      case "attachments.folder":
        return this.plugin.settings.attachments.folder;
      case "modules.plainEmail":
        return this.plugin.settings.modules.plainEmail;
      case "modules.outline":
        return this.plugin.settings.modules.outline;
      case "outline.maxWidth":
        return this.plugin.settings.outline.maxWidth;
      case "outline.titleOverflow":
        return this.plugin.settings.outline.titleOverflow;
      case "outline.showTitle":
        return this.plugin.settings.outline.showTitle;
      case "outline.showTasks":
        return this.plugin.settings.outline.showTasks;
      case "outline.showCountdown":
        return this.plugin.settings.outline.showCountdown;
      case "outline.showCalendar":
        return this.plugin.settings.outline.showCalendar;
      case "outline.confirmNewDiary":
        return this.plugin.settings.outline.confirmNewDiary;
      case "modules.timeMarker":
        return this.plugin.settings.modules.timeMarker;
      case "timeMarker.menuPosition":
        return this.plugin.settings.timeMarker.menuPosition;
      case "timeMarker.enableColor":
        return this.plugin.settings.timeMarker.enableColor;
      case "timeMarker.color":
        return this.plugin.settings.timeMarker.color;
      case "timeMarker.addNewlineAfter":
        return this.plugin.settings.timeMarker.addNewlineAfter;
      default:
        return undefined;
    }
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    switch (key) {
      case "modules.noteTabs":
        await this.plugin.setModuleEnabled("noteTabs", Boolean(value));
        break;
      case "modules.wordCount":
        await this.plugin.setModuleEnabled("wordCount", Boolean(value));
        this.update();
        break;
      case "wordCount.showNotes":
      case "wordCount.showFolders":
        this.plugin.settings.wordCount[key === "wordCount.showNotes" ? "showNotes" : "showFolders"] = Boolean(value);
        await this.plugin.saveSettings();
        break;
      case "modules.attachments":
        await this.plugin.setModuleEnabled("attachments", Boolean(value));
        this.update();
        break;
      case "attachments.folder":
        this.plugin.settings.attachments.folder = folderName(value) ?? DEFAULT_FOLDER;
        await this.plugin.saveSettings();
        break;
      case "modules.plainEmail":
        await this.plugin.setModuleEnabled("plainEmail", Boolean(value));
        break;
      case "modules.outline":
        await this.plugin.setModuleEnabled("outline", Boolean(value));
        this.update();
        break;
      case "outline.maxWidth":
        if (typeof value === "number" && Number.isFinite(value)) {
          this.plugin.settings.outline.maxWidth = value;
          await this.plugin.saveSettings();
        }
        break;
      case "outline.titleOverflow":
        this.plugin.settings.outline.titleOverflow = normalizeTitleOverflow(value);
        await this.plugin.saveSettings();
        break;
      case "outline.showTitle":
        this.plugin.settings.outline.showTitle = Boolean(value);
        await this.plugin.saveSettings();
        break;
      case "outline.showTasks":
        this.plugin.settings.outline.showTasks = Boolean(value);
        await this.plugin.saveSettings();
        break;
      case "outline.showCountdown":
        this.plugin.settings.outline.showCountdown = Boolean(value);
        await this.plugin.saveSettings();
        break;
      case "outline.showCalendar":
        this.plugin.settings.outline.showCalendar = Boolean(value);
        await this.plugin.saveSettings();
        this.update();
        break;
      case "outline.confirmNewDiary":
        this.plugin.settings.outline.confirmNewDiary = Boolean(value);
        await this.plugin.saveSettings();
        break;
      case "modules.timeMarker":
        await this.plugin.setModuleEnabled("timeMarker", Boolean(value));
        this.update();
        break;
      case "timeMarker.menuPosition":
        this.plugin.settings.timeMarker.menuPosition = normalizeMenuPosition(value);
        await this.plugin.saveSettings();
        break;
      case "timeMarker.enableColor":
        this.plugin.settings.timeMarker.enableColor = Boolean(value);
        await this.plugin.saveSettings();
        this.update();
        break;
      case "timeMarker.color":
        this.plugin.settings.timeMarker.color = normalizeHexColor(value);
        await this.plugin.saveSettings();
        break;
      case "timeMarker.addNewlineAfter":
        this.plugin.settings.timeMarker.addNewlineAfter = Boolean(value);
        await this.plugin.saveSettings();
        break;
    }
  }
}
