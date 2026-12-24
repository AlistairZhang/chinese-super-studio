import { App, PluginSettingTab, Setting } from "obsidian";
import type ChineseSuperStudioPlugin from "./main";
import {
  DEFAULT_TIME_COLOR,
  TimeMenuPosition,
  normalizeHexColor,
  normalizeMenuPosition,
} from "./modules/time-marker/core";

export interface OutlineSettings {
  /** 目录最大宽度（像素），同时不超过窗格宽度的 38%。 */
  maxWidth: number;
  /** 是否在目录顶部显示笔记名。 */
  showTitle: boolean;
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
  outline: boolean;
  timeMarker: boolean;
}

export type ModuleId = keyof ModuleToggles;

export interface StudioSettings {
  modules: ModuleToggles;
  outline: OutlineSettings;
  timeMarker: TimeMarkerSettings;
}

export const DEFAULT_SETTINGS: StudioSettings = {
  modules: {
    outline: true,
    timeMarker: true,
  },
  outline: {
    maxWidth: 300,
    showTitle: true,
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
    modules: { ...DEFAULT_SETTINGS.modules, ...(data.modules ?? {}) },
    outline: { ...DEFAULT_SETTINGS.outline, ...(data.outline ?? {}) },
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

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "面向中文写作的一站式工具箱。每个功能模块都可以单独开关，关闭后不会占用任何资源，也不会修改你的笔记文件。",
    });

    // ───────── 浮动目录 ─────────
    new Setting(containerEl).setName("浮动目录").setHeading();

    new Setting(containerEl)
      .setName("启用浮动目录")
      .setDesc("在每篇笔记左侧常驻显示飞书风格的分级目录：点击标题即可跳转，滚动时自动高亮当前章节，标题中的公式、加粗和行内代码会正常渲染。目录始终显示，无需手动展开。")
      .addToggle((toggle) => toggle
        .setValue(this.plugin.settings.modules.outline)
        .onChange(async (value) => {
          await this.plugin.setModuleEnabled("outline", value);
          this.display();
        }));

    if (this.plugin.settings.modules.outline) {
      new Setting(containerEl)
        .setName("目录最大宽度")
        .setDesc("目录最多占用的宽度（像素），同时不会超过文档窗格宽度的 38%。左侧留白不足时，正文会自动右移让出空间，不会被目录遮挡。")
        .addSlider((slider) => slider
          .setLimits(160, 400, 10)
          .setValue(this.plugin.settings.outline.maxWidth)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.outline.maxWidth = value;
            await this.plugin.saveSettings();
          }))
        .addExtraButton((button) => button
          .setIcon("reset")
          .setTooltip("恢复默认值")
          .onClick(async () => {
            this.plugin.settings.outline.maxWidth = DEFAULT_SETTINGS.outline.maxWidth;
            await this.plugin.saveSettings();
            this.display();
          }));

      new Setting(containerEl)
        .setName("显示笔记名")
        .setDesc("在目录顶部显示当前笔记的文件名。")
        .addToggle((toggle) => toggle
          .setValue(this.plugin.settings.outline.showTitle)
          .onChange(async (value) => {
            this.plugin.settings.outline.showTitle = value;
            await this.plugin.saveSettings();
          }));
    }

    // ───────── 插入时间 ─────────
    new Setting(containerEl).setName("插入时间").setHeading();

    new Setting(containerEl)
      .setName("启用右键插入时间")
      .setDesc("在编辑器右键菜单中显示「插入时间」，展开二级菜单后可在光标处插入当前日期（如 2026年12月24日）或日期与时间（如 2026年12月24日23:00）。")
      .addToggle((toggle) => toggle
        .setValue(this.plugin.settings.modules.timeMarker)
        .onChange(async (value) => {
          await this.plugin.setModuleEnabled("timeMarker", value);
          this.display();
        }));

    if (this.plugin.settings.modules.timeMarker) {
      new Setting(containerEl)
        .setName("右键菜单位置")
        .setDesc("调整「插入时间」在编辑器右键菜单中的显示位置，修改后立即生效。")
        .addDropdown((dropdown) => {
          (Object.keys(TIME_MENU_POSITION_LABELS) as TimeMenuPosition[]).forEach((key) => {
            dropdown.addOption(key, TIME_MENU_POSITION_LABELS[key]);
          });
          dropdown
            .setValue(this.plugin.settings.timeMarker.menuPosition)
            .onChange(async (value) => {
              this.plugin.settings.timeMarker.menuPosition = normalizeMenuPosition(value);
              await this.plugin.saveSettings();
            });
        });

      new Setting(containerEl)
        .setName("为时间添加文字颜色")
        .setDesc("开启后使用 <font color=\"...\"> 标签包裹插入的时间，方便在正文中醒目标记。")
        .addToggle((toggle) => toggle
          .setValue(this.plugin.settings.timeMarker.enableColor)
          .onChange(async (value) => {
            this.plugin.settings.timeMarker.enableColor = value;
            await this.plugin.saveSettings();
            this.display();
          }));

      if (this.plugin.settings.timeMarker.enableColor) {
        const colorSetting = new Setting(containerEl)
          .setName("文字颜色")
          .setDesc(`当前色值：${this.plugin.settings.timeMarker.color}（默认红色 #ff0000）。`);

        colorSetting
          .addColorPicker((picker) => picker
            .setValue(this.plugin.settings.timeMarker.color)
            .onChange(async (value) => {
              const normalized = normalizeHexColor(value);
              this.plugin.settings.timeMarker.color = normalized;
              colorSetting.setDesc(`当前色值：${normalized}（默认红色 #ff0000）。`);
              await this.plugin.saveSettings();
            }))
          .addExtraButton((button) => button
            .setIcon("reset")
            .setTooltip("恢复默认红色")
            .onClick(async () => {
              this.plugin.settings.timeMarker.color = DEFAULT_TIME_COLOR;
              await this.plugin.saveSettings();
              this.display();
            }));
      }

      new Setting(containerEl)
        .setName("插入后自动换行")
        .setDesc("在插入的时间后面自动添加一个换行符，光标移至下一行，方便直接继续书写。")
        .addToggle((toggle) => toggle
          .setValue(this.plugin.settings.timeMarker.addNewlineAfter)
          .onChange(async (value) => {
            this.plugin.settings.timeMarker.addNewlineAfter = value;
            await this.plugin.saveSettings();
          }));
    }
  }
}
