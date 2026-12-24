# Chinese Super Studio

[English](#features) | [简体中文](#简体中文)

An all-in-one modular toolkit tailored for Chinese writing in Obsidian. Every feature is isolated in its own module that can be enabled or disabled independently without affecting your notes or wasting resources. All in-app settings and labels are written in Simplified Chinese.

## Features

### 1. Persistent Floating Outline

A Feishu-style document outline pinned to the left edge of every Markdown pane.

- **Always visible**: Displayed automatically whenever a note is open, with no expand/collapse button or manual toggle required.
- **Click to jump**: Click any heading to scroll directly to it. Duplicate heading names are distinguished by their exact source line.
- **Scroll highlight**: Highlights the current section automatically as you scroll and keeps the active entry in view.
- **Rich heading rendering**: Uses Obsidian's native Markdown renderer so LaTeX math, bold text, and inline code display properly, while numbered headings are not turned into lists.
- **Adaptive non-overlapping layout**: Uses existing left margin space first and smoothly reflows the document body only when needed, capped at 38% of the pane width.
- **Keyboard navigation**: Supports `ArrowUp`, `ArrowDown`, `Home`, `End`, and `Enter` when focused. Works across Editing, Live Preview, and Reading modes.

### 2. Right-Click Chinese Timestamp Insertion

A streamlined context menu entry in the Markdown editor for inserting Chinese date and time stamps at the cursor position.

- **Two submenu options** with live preview:
  - Date only: `<font color="#ff0000">2026年12月24日</font>`
  - Date and time: `<font color="#ff0000">2026年12月24日23:14</font>`
- **Configurable menu placement**: Choose where the entry appears in the right-click menu (top of menu, Insert section, Clipboard section, or bottom).
- **Optional text color**: Toggle colored `<font color="...">` wrapping and pick any custom color (defaults to `#ff0000`).
- **Auto-newline**: Optionally append a newline after the inserted timestamp so the cursor is immediately ready on the next line.

## Settings

All settings are organized by module in **Settings → Chinese Super Studio** (Simplified Chinese interface) and integrate with Obsidian's global Settings Search (Obsidian 1.13.0+):

| Module | Setting | Description | Default |
| --- | --- | --- | --- |
| Floating Outline | Enable Floating Outline | Toggle the entire module on or off | On |
| Floating Outline | Maximum outline width | Maximum width in pixels (160–400 px, capped at 38% of pane width) | `300` |
| Floating Outline | Show note title | Display the current note filename above the outline | On |
| Time Marker | Enable right-click timestamp | Toggle the context menu entry on or off | On |
| Time Marker | Context menu position | Top of menu / Insert section / Clipboard section / Bottom | Top of menu |
| Time Marker | Colored timestamp | Wrap inserted timestamps in `<font color="...">` | On |
| Time Marker | Text color | Custom hex color via color picker | `#ff0000` |
| Time Marker | Auto-newline | Append a newline after inserting a timestamp | On |

## Installation

### From Obsidian Community Plugins

1. Open **Settings → Community plugins** in Obsidian.
2. Search for **Chinese Super Studio**, click **Install**, and enable it.

### Via BRAT (Beta Testing)

1. Install and enable the **BRAT** plugin.
2. Run `BRAT: Add a beta plugin for testing` from the Command Palette.
3. Enter `AlistairZhang/chinese-super-studio`, confirm, and enable **Chinese Super Studio**.

### Manual Installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/AlistairZhang/chinese-super-studio/releases).
2. Place them in `<your-vault>/.obsidian/plugins/chinese-super-studio/`.
3. Reload Obsidian and enable **Chinese Super Studio** in **Settings → Community plugins**.

## Development

```bash
npm install
npm run dev     # Watch source files and rebuild continuously
npm run build   # Type-check and build production main.js
npm test        # Run unit tests
```

## Credits & License

- The floating outline module is ported from [lzjin426/obsidian-feishu-outline](https://github.com/lzjin426/obsidian-feishu-outline) (MIT License, Copyright (c) 2026 Fullstop), adapted to always-visible mode with configurable width and title display. This project is not affiliated with Feishu.
- The timestamp module is streamlined from [fengsy2007/obsidian-time-marker](https://github.com/fengsy2007/obsidian-time-marker) (MIT License, inspired by [Gru80/obsidian-timestamper](https://github.com/Gru80/obsidian-timestamper)), redesigned as a right-click submenu with configurable menu position, color wrapping, and auto-newline.

Licensed under the [MIT License](LICENSE).

---

## 简体中文

面向中文写作的 Obsidian 一站式工具箱。所有功能按模块组织，可在设置中单独开关；关闭的模块不会占用资源，插件也不会修改你的笔记文件。插件内所有设置项与说明均为简体中文，并支持 Obsidian 1.13+ 全局设置搜索。

### 功能模块

#### 1. 浮动目录

飞书风格的常驻目录，显示在每篇笔记的左侧。

- **始终显示**：打开笔记即可看到目录，没有展开或收起按钮，无需手动点击。
- **点击跳转**：点击目录项跳到对应标题；同名标题按其在原文中的位置区分。
- **滚动高亮**：滚动正文时自动高亮当前章节，并让该项保持在目录可见范围内。
- **渲染公式与格式**：标题中的 LaTeX 公式、加粗、行内代码等正常显示；数字开头的标题不会被误排成列表。
- **不遮挡正文**：优先利用正文左侧留白；留白不够时正文自动右移并重新换行，目录最多占窗格宽度的 38%。
- **键盘操作**：焦点在目录中时，可用 ↑ ↓ / Home / End 选择目录项，按 Enter 跳转。编辑、实时预览与阅读模式通用。

#### 2. 右键插入时间

在 Markdown 编辑器中右键即可看到 **「插入时间」** 菜单项，展开二级菜单后提供两个常用中文时间格式，点击直接插入到当前光标位置：

- **日期**：例如 `<font color="#ff0000">2026年12月24日</font>`
- **日期与时间**：例如 `<font color="#ff0000">2026年12月24日23:14</font>`

支持在中文设置页中自由调整：
- **右键菜单位置**：菜单最顶部、「插入」分组附近、「剪切／复制／粘贴」分组附近、菜单最底部。
- **文字颜色**：支持一键开关 `<font color="...">` 标签并通过取色器更换颜色（默认红色 `#ff0000`）。
- **插入后自动换行**：默认开启，插入时间后光标自动移至下一行行首，方便继续书写。

### 安装方法

- **社区插件市场**：在 Obsidian「设置 → 第三方插件」中搜索 **Chinese Super Studio** 安装并启用。
- **手动安装**：从 [Releases](https://github.com/AlistairZhang/chinese-super-studio/releases) 下载 `main.js`、`manifest.json`、`styles.css`，放入知识库的 `.obsidian/plugins/chinese-super-studio/` 目录后重载 Obsidian 即可。

### 致谢与许可

- 浮动目录模块移植自 [lzjin426/obsidian-feishu-outline](https://github.com/lzjin426/obsidian-feishu-outline)（MIT 许可，Copyright (c) 2026 Fullstop）。本项目与飞书官方无关。
- 插入时间模块精简移植自 [fengsy2007/obsidian-time-marker](https://github.com/fengsy2007/obsidian-time-marker)（MIT 许可，参考自 [Gru80/obsidian-timestamper](https://github.com/Gru80/obsidian-timestamper)）。
- 本项目采用 [MIT](LICENSE) 开源许可。
