# Chinese Super Studio

An all-in-one toolkit for Chinese writing in Obsidian. Every feature lives in its own module that can be switched on or off independently. The plugin's interface and documentation are in Simplified Chinese.

---

面向中文写作的 Obsidian 一站式工具箱。所有功能按模块组织，可在设置中单独开关；关闭的模块不会占用资源，插件也不会改动你的笔记文件。

## 功能模块

### 浮动目录

飞书风格的常驻目录，显示在每篇笔记的左侧。

- **始终显示**：打开笔记即可看到目录，没有展开、收起按钮，也不需要手动点击。
- **点击跳转**：点击目录项跳到对应标题；同名标题按其在原文中的位置区分。
- **滚动高亮**：滚动正文时自动高亮当前章节，并让该项保持在目录可见范围内。
- **渲染公式与格式**：标题中的 LaTeX 公式、加粗、行内代码等正常显示；数字开头的标题不会被误排成列表。
- **不遮挡正文**：优先利用正文左侧留白；留白不够时正文自动右移并重新换行。目录最多占窗格宽度的 38%。
- **键盘操作**：焦点在目录中时，可用 ↑ ↓ / Home / End 选择目录项，按 Enter 跳转。
- 编辑、实时预览、阅读三种模式共用同一份目录；每个窗格各自显示自己的目录。

可调整的设置：

| 设置项 | 说明 | 默认值 |
| --- | --- | --- |
| 启用浮动目录 | 开关整个模块 | 开启 |
| 目录最大宽度 | 160–400 像素，同时不超过窗格宽度的 38% | 300 |
| 显示笔记名 | 在目录顶部显示当前笔记的文件名 | 开启 |

### 插入时间

在 Markdown 编辑器中右键即可看到 **「插入时间」** 菜单项，展开二级菜单后提供两个常用中文时间格式，点击直接插入到当前光标位置：

- **日期**：例如 `<font color="#ff0000">2026年12月24日</font>`
- **日期与时间**：例如 `<font color="#ff0000">2026年12月24日23:14</font>`

可调整的设置：

| 设置项 | 说明 | 默认值 |
| --- | --- | --- |
| 启用右键插入时间 | 开关整个模块 | 开启 |
| 右键菜单位置 | 可选：菜单最顶部、「插入」分组附近、「剪切／复制／粘贴」分组附近、菜单最底部 | 菜单最顶部 |
| 为时间添加文字颜色 | 使用 `<font color="...">` 包裹插入的时间 | 开启 |
| 文字颜色 | 通过取色器自定义文字颜色 | `#ff0000`（红色） |
| 插入后自动换行 | 在时间后自动添加一个换行符，方便直接继续书写 | 开启 |

> 更多中文写作模块正在开发中。

## 安装

### 通过 BRAT 安装（测试版）

1. 在 Obsidian 第三方插件市场安装并启用 **BRAT**。
2. 打开命令面板，运行 `BRAT: Add a beta plugin for testing`。
3. 填入 `AlistairZhang/chinese-super-studio`，确认后启用 **Chinese Super Studio**。

### 手动安装

1. 从 [Releases](https://github.com/AlistairZhang/chinese-super-studio/releases) 下载最新版本的 `main.js`、`manifest.json`、`styles.css`。
2. 放入知识库的 `.obsidian/plugins/chinese-super-studio/` 目录。
3. 重启 Obsidian，在「设置 → 第三方插件」中启用 **Chinese Super Studio**。

## 开发

```bash
npm install
npm run dev     # 监听源码并持续构建
npm run build   # 类型检查并生成正式版 main.js
npm test        # 运行单元测试
```

发布新版本：`npm version patch`（或 `minor` / `major`）会同步更新 `manifest.json` 和 `versions.json`，随后 `git push --follow-tags`，GitHub Actions 会自动构建并创建 Release。

## 致谢

- 浮动目录模块移植自 [lzjin426/obsidian-feishu-outline](https://github.com/lzjin426/obsidian-feishu-outline)（MIT 许可，Copyright (c) 2026 Fullstop），并改为常驻显示、增加了宽度和笔记名设置。本项目与飞书官方无关。
- 插入时间模块精简移植自 [fengsy2007/obsidian-time-marker](https://github.com/fengsy2007/obsidian-time-marker)（MIT 许可，参考自 [Gru80/obsidian-timestamper](https://github.com/Gru80/obsidian-timestamper)），改为右键二级菜单并支持自定义菜单位置。

## 许可

[MIT](LICENSE)
