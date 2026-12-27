# Chinese Super Studio

[English](#features) | [简体中文](#简体中文)

An all-in-one modular toolkit tailored for Chinese writing in Obsidian. Every feature is isolated in its own module that can be enabled or disabled independently without affecting your notes or wasting resources. All in-app settings and labels are written in Simplified Chinese.

## Features

### 1. Note Sidebar

The sidebar on the left of each Markdown pane contains the document outline, tasks, countdowns and daily notes calendar.

- **Always visible**: Displayed automatically whenever a note is open, with no expand/collapse button or manual toggle required.
- **Click to jump**: Click any heading to scroll directly to it. Duplicate heading names are distinguished by their exact source line.
- **Scroll highlight**: Highlights the current section automatically as you scroll and keeps the active entry in view.
- **Long headings** can end with an ellipsis or wrap to show the full text. The same setting applies to the note title when visible.
- **Rich heading rendering**: Uses Obsidian's native Markdown renderer so LaTeX math, bold text, and inline code display properly, while numbered headings are not turned into lists.
- **Adaptive non-overlapping layout**: Uses existing left margin space first and smoothly reflows the document body only when needed, capped at 38% of the pane width.
- **Keyboard navigation**: Supports `ArrowUp`, `ArrowDown`, `Home`, `End`, and `Enter` when focused. Works across Editing, Live Preview, and Reading modes.
- **Tasks** shows unchecked items from across the vault. A daily note's date is the due date for its tasks. Tasks in other notes have no due date. Click a task to jump to its source or check it off to update the original note.
- **Countdowns** shows the days remaining until each deadline. Use **+** to add one or click an entry to edit or delete it.
- **Daily notes calendar** stays in the bottom left as the outline scrolls. Click a date to open its note or confirm creation using the Daily notes core plugin's folder, format and template. Green cells mark existing notes. Red cells mark notes with unchecked tasks (`- [ ]`). The arrows change months and **今** returns to this month.

### 2. Right-Click Chinese Timestamp Insertion

A streamlined context menu entry in the Markdown editor for inserting Chinese date and time stamps at the cursor position.

- **Two submenu options** with live preview:
  - Date only: `<font color="#ff0000">2026年12月24日</font>`
  - Date and time: `<font color="#ff0000">2026年12月24日23:14</font>`
- **Configurable menu placement**: Choose where the entry appears in the right-click menu (top of menu, Insert section, Clipboard section, or bottom).
- **Optional text color**: Toggle colored `<font color="...">` wrapping and pick any custom color (defaults to `#ff0000`).
- **Auto-newline**: Optionally append a newline after the inserted timestamp so the cursor is immediately ready on the next line.

### 3. Email addresses as plain text

Email addresses and `mailto:` links stay selectable and copyable in Live Preview, Source mode and Reading view. Clicking them, even with Command or Ctrl held down, never opens a mail app. For a link such as `[Contact](mailto:name@example.org)`, Reading view keeps the label “Contact”. Toggle the feature off to restore links. The Markdown file stays unchanged.

### 4. Attachment management

Turn this module on to save files pasted or dropped into Markdown notes in one subfolder per directory. The first attachment creates the folder. Images use the note's name with a three-digit minimum sequence, such as `Study-001.png` and `Study-002.jpg`. Documents keep their names, with a numeric suffix on collisions. Managed images follow the note when it moves or changes name in Obsidian.

Each note gets an independent copy of a shared attachment. Repeated references within a note point to one file. Changes to a copy stay local to that note. Use **整理历史附件** from the command palette or **预览整理** in settings to review moves, copies and extra disk space for the current note, its folder and subfolders, or the entire vault. The preview starts with images. Other supported files are optional.

The module works with indexed local Markdown links and embeds. It leaves external URLs, code blocks and properties alone. Obsidian handles link updates on moves, so enable automatic internal link updates. Disable any other plugin that also handles the same paste, rename or move operations.

### 5. Word counts in the file explorer

Turn on **字数统计** in the plugin settings to show counts next to Markdown notes (`2100字`) and folders (`4篇·12680字`). Folder totals include subfolders. An empty note counts as one note with zero words. Folders without Markdown notes have no label. You can hide either type of label separately.

The counter estimates Microsoft Word's word count for mixed Chinese and English text. It counts headings, table cells and visible link labels. It skips properties, comments, fenced or indented code blocks, images and embedded notes. Only `.md` files contribute. Punctuation and complex formatting can produce differences from Word.

The first scan runs in batches on your device. The local cache stores paths, modification times, sizes and counts. No note text is stored in the cache. Edits update the note and its parent folders after a short pause. Use **重新统计** to rebuild the cache.

### 6. Open notes in new tabs

Turn on **在新标签页打开笔记** under **标签页** to keep your current note open when you click a Markdown file in the file explorer or a date in the daily notes calendar. If the note is already open, Obsidian switches to its tab. Notes with the same name in different folders have separate tabs.

The current tab is reused if it is empty and unpinned. Attachments, links in the note body and shortcuts for splits and new windows keep their usual behavior. This setting is off by default.

## Settings

All settings are organized by module in **Settings → Chinese Super Studio** (Simplified Chinese interface) and integrate with Obsidian's global Settings Search (Obsidian 1.13.0+):

| Module | Setting | Description | Default |
| --- | --- | --- | --- |
| Note Sidebar | Enable Note Sidebar | Toggle the entire module on or off | On |
| Note Sidebar | Maximum sidebar width | Maximum width in pixels (160–400 px, capped at 38% of pane width) | `300` |
| Note Sidebar | Long headings | Single line with an ellipsis or wrap to show the full title | Single line with an ellipsis |
| Note Sidebar | Show note title | Display the current note filename above the outline | On |
| Note Sidebar | Show tasks | List unchecked tasks above the countdowns | On |
| Note Sidebar | Show countdowns | Track multiple deadlines above the calendar | On |
| Note Sidebar | Show daily notes calendar | Keep a calendar below the outline. Requires the Daily notes core plugin | On |
| Note Sidebar | Confirm new daily notes | Ask before creating a missing note | On |
| Tabs | Open notes in new tabs | Keep the current note open and switch to an existing tab when available | Off |
| Time Marker | Enable right-click timestamp | Toggle the context menu entry on or off | On |
| Time Marker | Context menu position | Top of menu / Insert section / Clipboard section / Bottom | Top of menu |
| Time Marker | Colored timestamp | Wrap inserted timestamps in `<font color="...">` | On |
| Time Marker | Text color | Custom hex color via color picker | `#ff0000` |
| Time Marker | Auto-newline | Append a newline after inserting a timestamp | On |
| Attachments | Enable attachment management | Handle new files, shared links, note moves and renames | Off |
| Attachments | Folder name | A single subfolder name, relative to each note | `附件库` |
| Attachments | Preview | Review existing attachments before organizing | Manual |
| Word count | Enable word counts | Count Markdown notes locally and show totals in the file explorer | Off |
| Word count | Show note counts | Show a word count next to each note | On |
| Word count | Show folder totals | Show the number of notes and their combined word count | On |
| Word count | Recount all notes | Rebuild the local cache | Manual |
| Email addresses | Show email addresses as plain text | Disable clicks on email addresses and mailto links | On |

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

- The document outline in the note sidebar is ported from [lzjin426/obsidian-feishu-outline](https://github.com/lzjin426/obsidian-feishu-outline) (MIT License, Copyright (c) 2026 Fullstop), adapted to always-visible mode with configurable width and title display. This project is not affiliated with Feishu.
- The timestamp module is streamlined from [fengsy2007/obsidian-time-marker](https://github.com/fengsy2007/obsidian-time-marker) (MIT License, inspired by [Gru80/obsidian-timestamper](https://github.com/Gru80/obsidian-timestamper)), redesigned as a right-click submenu with configurable menu position, color wrapping, and auto-newline.
- [Plain Links Tools](https://github.com/soheidon/Plain-Links-Tools) by Sohei IDE inspired the email display option.
- [Novel Word Count](https://github.com/isaaclyman/novel-word-count-obsidian) by Isaac Lyman inspired the file explorer display. The independent counter uses [Lezer's Markdown parser](https://github.com/lezer-parser/markdown) (MIT).

Licensed under the [MIT License](LICENSE).

---

## 简体中文

面向中文写作的 Obsidian 工具箱。各模块可在设置中单独开关。插件内的设置项与说明均为简体中文，支持 Obsidian 1.13+ 全局设置搜索。

### 功能模块

#### 1. 笔记左侧栏

笔记左侧栏包含文档目录、待办事项、倒计时和日记日历。

- **始终显示**：打开笔记即可看到目录，没有展开或收起按钮，无需手动点击。
- **点击跳转**：点击目录项跳到对应标题；同名标题按其在原文中的位置区分。
- **滚动高亮**：滚动正文时自动高亮当前章节，并让该项保持在目录可见范围内。
- **长标题显示方式**可选「单行省略（…）」或「换行显示完整标题」，默认为单行省略。目录顶部的笔记名也按此设置显示。
- **渲染公式与格式**：标题中的 LaTeX 公式、加粗、行内代码等正常显示；数字开头的标题不会被误排成列表。
- **不遮挡正文**：优先利用正文左侧留白；留白不够时正文自动右移并重新换行，目录最多占窗格宽度的 38%。
- **键盘操作**：焦点在目录中时，可用 ↑ ↓ / Home / End 选择目录项，按 Enter 跳转。编辑、实时预览与阅读模式通用。
- **待办事项**汇总库内未勾选的任务。日记中的任务以日记日期为截止日，其他笔记中的任务不设日期。点击文字可跳转到原文，勾选会同步更新原笔记。
- **倒计时**可同时显示多个事项的剩余天数。点击「＋」添加，点击已有事项可修改或删除。
- **日记日历**固定在目录下方的左下角。点击日期打开当天的日记，点击左右箭头切换月份，点击「今」回到本月。淡绿色表示已有日记，含未勾选待办（`- [ ]`）的日期优先显示淡红色。悬停可查看未完成数量，开启待办事项后还可查看待办内容。
- 在「设置 → Chinese Super Studio → 笔记左侧栏」中可切换「显示待办事项」「显示倒计时」「显示日记日历」和「新建日记前确认」。这些选项默认开启。新建日记沿用「日记」核心插件的目录、日期格式和模板。

#### 2. 右键插入时间

在 Markdown 编辑器中右键即可看到 **「插入时间」** 菜单项，展开二级菜单后提供两个常用中文时间格式，点击直接插入到当前光标位置：

- **日期**：例如 `<font color="#ff0000">2026年12月24日</font>`
- **日期与时间**：例如 `<font color="#ff0000">2026年12月24日23:14</font>`

支持在中文设置页中自由调整：
- **右键菜单位置**：菜单最顶部、「插入」分组附近、「剪切／复制／粘贴」分组附近、菜单最底部。
- **文字颜色**：支持一键开关 `<font color="...">` 标签并通过取色器更换颜色（默认红色 `#ff0000`）。
- **插入后自动换行**：默认开启，插入时间后光标自动移至下一行行首，方便继续书写。

#### 3. 邮箱地址仅显示为文本

这项功能默认开启。在阅读模式、实时预览和源码模式下，邮箱地址都可以选中和复制。点击邮箱地址不会打开邮件应用，即使按住 Command 或 Ctrl 也一样。

手写的邮件链接也受此设置控制。例如，`[联系作者](mailto:name@example.org)` 在阅读模式下只显示「联系作者」。关闭开关即可恢复链接。切换开关不会改写笔记。

#### 4. 附件管理

在「设置 → Chinese Super Studio → 附件管理」中开启。首次使用时，请停用其他接管附件粘贴、移动或改名的插件，并在「文件与链接」中开启自动更新内部链接。

- **按目录存放**。第一次向笔记粘贴或拖入附件时，插件会在笔记旁新建「附件库」。同一目录里的笔记共用这个文件夹。修改附件目录名后，可用「预览整理」迁移旧文件。
- **图片按笔记编号**。在「研究方法.md」里插入两张图片，得到「研究方法-001.png」和「研究方法-002.jpg」。PDF、Word 等文件保留原名，重名时加上「 (2)」等序号。
- **每篇笔记各存一份**。如果 A 和 B 引用了同一张图片，整理后会分别使用「A-001.png」和「B-001.png」。同一篇笔记多处引用这张图，只保留一份。修改 A 的图片不会改变 B 的图片。
- **图片跟随笔记**。在 Obsidian 里给笔记改名或移动笔记，已经按规则存放的图片会跟着改名或移动。目标位置已有同名文件时，插件会另选序号。

要整理以前添加的附件，点击「预览整理」，也可以在命令面板搜索「整理历史附件」。可选当前笔记、当前文件夹及子文件夹、整个库。预览会列出原路径、目标路径、复制数量和预计增加的空间。默认只处理图片，如需整理其他文档、音视频或压缩包，可在预览里勾选。确认后才会执行。

插件根据 Obsidian 能识别的正文链接和嵌入内容整理本地附件。网址、代码块和笔记属性里的内容不参与整理。若其他软件也使用这些文件，批量整理前请先备份，检查外部引用。

#### 5. 字数统计

在「设置 → Chinese Super Studio → 字数统计」中开启。左侧文件列表会在笔记名右侧显示 `2100字`，在文件夹名右侧显示 `4篇·12680字`。两种显示可以单独关闭。如果你正在使用 Novel Word Count，建议先停用它，避免重复显示。

- **统计范围**。只统计 `.md` 笔记，文件夹合计包含所有子文件夹。空笔记计为一篇，显示 `0字`。没有笔记的文件夹不显示统计。图片、PDF、Word 文档、白板等文件都不计入。
- **计算方式**。按 Word 的字数规则估算中英文混排内容。汉字和常见中文标点逐个计数，英文按单词计数，`12.5%` 算一个字。标题、表格文字、链接显示文字计入字数。笔记属性、注释、代码块、图片和嵌入的其他笔记不计入。部分标点和复杂排版的结果可能与 Word 有差异。
- **更新方式**。首次开启时分批读取笔记。停止输入约半秒后，笔记及上级文件夹的数字会自动更新。缓存只在本机保存文件路径、修改时间、大小和字数，不保存笔记正文。需要时可点击「重新统计」。

#### 6. 在新标签页打开笔记

在「设置 → Chinese Super Studio → 标签页」中开启「在新标签页打开笔记」。开启后，点击左侧文件列表中的 Markdown 笔记或日历中的日期，当前笔记会留在原标签页。这个选项默认关闭。

- 笔记已打开时，直接切换到原标签页。不同文件夹里的同名笔记会分别打开。
- 当前标签页空白且未固定时，优先使用这个空白页。已固定的标签页会保留。
- 新建日记时沿用原有的确认设置。附件、正文链接、分屏和新窗口快捷键仍按原来的方式打开。

### 安装方法

- **社区插件市场**：在 Obsidian「设置 → 第三方插件」中搜索 **Chinese Super Studio** 安装并启用。
- **手动安装**：从 [Releases](https://github.com/AlistairZhang/chinese-super-studio/releases) 下载 `main.js`、`manifest.json`、`styles.css`，放入知识库的 `.obsidian/plugins/chinese-super-studio/` 目录后重载 Obsidian 即可。

### 致谢与许可

- 笔记左侧栏中的文档目录移植自 [lzjin426/obsidian-feishu-outline](https://github.com/lzjin426/obsidian-feishu-outline)（MIT 许可，Copyright (c) 2026 Fullstop）。本项目与飞书官方无关。
- 插入时间模块精简移植自 [fengsy2007/obsidian-time-marker](https://github.com/fengsy2007/obsidian-time-marker)（MIT 许可，参考自 [Gru80/obsidian-timestamper](https://github.com/Gru80/obsidian-timestamper)）。
- 邮箱地址的显示功能参考了 Sohei IDE 的 [Plain Links Tools](https://github.com/soheidon/Plain-Links-Tools)。
- 文件列表的显示方式参考了 Isaac Lyman 的 [Novel Word Count](https://github.com/isaaclyman/novel-word-count-obsidian)。字数统计模块独立实现，使用 [Lezer Markdown 解析器](https://github.com/lezer-parser/markdown)（MIT 许可）。
- 本项目采用 [MIT](LICENSE) 开源许可。
