/*
 * 右键插入时间模块：只在编辑器右键菜单中提供一个「插入时间」入口，
 * 展开二级菜单后可选择插入日期（2026年12月24日）或日期与时间（2026年12月24日23:00）。
 * 移植并精简自 fengsy2007/obsidian-time-marker（MIT 许可）。
 */

import { Component, Editor, Menu, MenuItem } from "obsidian";
import type ChineseSuperStudioPlugin from "../../main";
import type { TimeMarkerSettings } from "../../settings";
import { TIME_PRESETS, applyMenuPosition, wrapWithColor } from "./core";

interface MenuItemWithSubmenu extends MenuItem {
  setSubmenu?: () => Menu;
}

interface InternalMenu extends Menu {
  sections?: string[];
  items?: unknown[];
}

export class TimeMarkerModule extends Component {
  constructor(private readonly plugin: ChineseSuperStudioPlugin) {
    super();
  }

  private get settings(): TimeMarkerSettings {
    return this.plugin.settings.timeMarker;
  }

  onload(): void {
    this.registerEvent(
      this.plugin.app.workspace.on("editor-menu", (menu, editor) => {
        this.addEditorMenuItem(menu, editor);
      }),
    );
  }

  private addEditorMenuItem(menu: Menu, editor: Editor): void {
    const previewNow = new Date();
    const position = this.settings.menuPosition;

    let parentItem: MenuItemWithSubmenu | null = null;
    menu.addItem((item) => {
      const extItem = item as MenuItemWithSubmenu;
      parentItem = extItem;
      extItem.setTitle("插入时间").setIcon("clock");

      if (typeof extItem.setSubmenu === "function") {
        const submenu = extItem.setSubmenu();
        for (const preset of TIME_PRESETS) {
          submenu.addItem((subItem) => {
            subItem
              .setTitle(`${preset.label}（${preset.format(previewNow)}）`)
              .setIcon(preset.icon)
              .onClick(() => this.insertText(editor, preset.format(new Date())));
          });
        }
      } else {
        // 极端情况下若当前环境不支持二级菜单，直接点击插入日期与时间
        extItem.onClick(() => this.insertText(editor, TIME_PRESETS[1].format(new Date())));
      }
    });

    if (parentItem) {
      applyMenuPosition(menu as InternalMenu, parentItem, position);
    }
  }

  private insertText(editor: Editor, rawText: string): void {
    const { enableColor, color } = this.settings;
    const output = wrapWithColor(rawText, enableColor, color);
    editor.replaceSelection(output);
    editor.focus();
  }
}
