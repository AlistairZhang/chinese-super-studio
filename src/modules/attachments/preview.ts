import { App, Modal, Setting, TFile } from "obsidian";
import { parent, sizeLabel } from "./core";
import type { Library, Plan, Selection } from "./library";

export class AttachmentPreview extends Modal {
  private range: string;
  private documents = false;
  private page = 0;

  constructor(app: App, private readonly library: Library, private readonly note: TFile | null,
    private readonly apply: (selection: Selection, plan: Plan) => void) {
    super(app);
    this.range = note ? "note" : "vault";
  }

  onOpen(): void {
    this.setTitle("整理历史附件");
    const { contentEl } = this;
    const note = this.note;
    new Setting(contentEl).setName("整理范围").addDropdown(d => {
      if (note) {
        d.addOption("note", "当前笔记");
        d.addOption("folder", "当前文件夹及子文件夹");
      }
      d.addOption("vault", "整个库").setValue(this.range).onChange(value => {
        this.range = value;
        this.renderPlan();
      });
    });
    new Setting(contentEl).setName("同时整理文档、音视频和压缩包")
      .setDesc("默认只整理图片。其他附件保留原名，遇到重名时加序号。")
      .addToggle(t => t.setValue(this.documents).onChange(value => {
        this.documents = value;
        this.renderPlan();
      }));
    this.contentEl.createDiv({ cls: "cs-attachment-plan" });
    this.renderPlan();
  }

  private renderPlan(): void {
    const note = this.note;
    const dir = note ? parent(note.path) : "";
    const notes = this.range === "note" && note ? [note] : this.app.vault.getMarkdownFiles()
      .filter(file => this.range === "vault" || !dir || file.path.startsWith(dir + "/"))
      .sort((a, b) => a.path.localeCompare(b.path));
    const selection = { notes, documents: this.documents };
    const plan = this.library.plan(selection);
    const copies = plan.tasks.filter(t => t.kind === "copy");
    const bytes = copies.reduce((total, task) => total + task.size, 0);
    const root = this.contentEl.querySelector<HTMLElement>(".cs-attachment-plan")!;
    root.empty();
    root.createDiv({ cls: "cs-attachment-scope", text: this.range === "note" && note ? note.path :
      (this.range === "vault" || !dir ? "整个库" : dir) + " · " + notes.length + " 篇笔记" });
    root.createEl("p", { text: plan.tasks.length ?
      "移动或改名 " + (plan.tasks.length - copies.length) + " 份，复制 " + copies.length +
      " 份，预计增加 " + sizeLabel(bytes) + "。" : "没有需要整理的附件。" });
    if (copies.length) root.createEl("p", { text: "共用同一附件的笔记将各有一份。修改其中一份不会影响其他笔记。" });
    if (plan.skipped) root.createEl("p", { text: "索引不完整或链接格式不支持，已跳过 " + plan.skipped + " 项。" });
    const list = root.createDiv({ cls: "cs-attachment-list" });
    const more = root.createDiv();
    this.page = 0;
    const renderPage = () => {
      list.empty();
      more.empty();
      const count = 40;
      for (const task of plan.tasks.slice(this.page * count, (this.page + 1) * count)) {
        const line = list.createDiv();
        line.createEl("strong", { text: (task.kind === "copy" ? "复制" : "移动") + " · " + task.note });
        line.createDiv({ text: task.source + " → " + task.dest });
      }
      list.scrollTop = 0;
      const pages = Math.ceil(plan.tasks.length / count);
      if (pages > 1) new Setting(more).setName((this.page + 1) + " / " + pages)
        .addButton(b => b.setButtonText("上一页").setDisabled(this.page === 0).onClick(() => { this.page--; renderPage(); }))
        .addButton(b => b.setButtonText("下一页").setDisabled(this.page + 1 === pages).onClick(() => { this.page++; renderPage(); }));
    };
    renderPage();
    const controls = new Setting(root);
    controls.addButton(b => b.setButtonText("取消").onClick(() => this.close()));
    if (plan.tasks.length) controls.addButton(b => b.setButtonText("确认整理 " + plan.tasks.length + " 项")
      .setCta().onClick(() => { this.close(); this.apply(selection, plan); }));
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
