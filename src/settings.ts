import { App, PluginSettingTab, Setting } from "obsidian";
import type ChineseSuperStudioPlugin from "./main";

export interface OutlineSettings {
  /** 目录最大宽度（像素），同时不超过窗格宽度的 38%。 */
  maxWidth: number;
  /** 是否在目录顶部显示笔记名。 */
  showTitle: boolean;
}

export interface ModuleToggles {
  outline: boolean;
}

export type ModuleId = keyof ModuleToggles;

export interface StudioSettings {
  modules: ModuleToggles;
  outline: OutlineSettings;
}

export const DEFAULT_SETTINGS: StudioSettings = {
  modules: {
    outline: true,
  },
  outline: {
    maxWidth: 300,
    showTitle: true,
  },
};

/** 按默认值深度合并已保存的设置，保证新增设置项在旧数据上也有默认值。 */
export function mergeSettings(saved: unknown): StudioSettings {
  const data = (saved && typeof saved === "object" ? saved : {}) as Partial<StudioSettings>;
  return {
    modules: { ...DEFAULT_SETTINGS.modules, ...(data.modules ?? {}) },
    outline: { ...DEFAULT_SETTINGS.outline, ...(data.outline ?? {}) },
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

    if (!this.plugin.settings.modules.outline) return;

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
}
