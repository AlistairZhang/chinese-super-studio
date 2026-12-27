import type { PaneType, TFile, Workspace, WorkspaceLeaf } from "obsidian";

// 保留多选、分屏、独立窗口以及系统菜单的快捷键。
export function isNoteClick(event: MouseEvent, destination: PaneType | boolean): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.shiftKey || event.altKey) return false;
  if (event.ctrlKey && event.metaKey) return false;
  if (event.ctrlKey || event.metaKey) return destination === "tab" || destination === true;
  return true;
}

export class NoteTabOpener {
  private readonly opening = new Set<string>();
  private readonly loading = new Set<WorkspaceLeaf>();

  async open(workspace: Workspace, file: TFile): Promise<void> {
    const { path } = file;
    if (this.opening.has(path)) return;
    this.opening.add(path);
    try {
      const current = workspace.getMostRecentLeaf();
      const state = current?.getViewState();
      if (state?.type === "markdown" && state.state?.file === path) return;

      // 后台标签页可能尚未加载。用保存的视图状态查找，不依赖编辑器实例。
      const existing = workspace.getLeavesOfType("markdown")
        .find(leaf => leaf.getViewState().state?.file === path);
      if (existing) {
        await workspace.revealLeaf(existing);
        return;
      }

      let target = current && state?.type === "empty" ? current : workspace.getLeaf("tab");
      // Obsidian 可能将固定的空白页也作为新标签页返回。此时在同组新建一页，
      // 同样保护关联页和另一次点击正在加载的标签页。
      const next = target.getViewState();
      if (next.pinned || next.group || this.loading.has(target)) {
        const siblings: WorkspaceLeaf[] = [];
        workspace.iterateAllLeaves(leaf => {
          if (leaf.parent === target.parent) siblings.push(leaf);
        });
        target = workspace.createLeafInParent(target.parent, siblings.indexOf(target) + 1);
      }
      this.loading.add(target);
      try {
        await target.openFile(file, { active: true });
      } finally {
        this.loading.delete(target);
      }
    } finally {
      this.opening.delete(path);
    }
  }
}
