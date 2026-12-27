import { App, Modal, Notice } from "obsidian";
import { Countdown, CountdownChange, daysLeft, dayText } from "./core";

export class CountdownEditor extends Modal {
  private saving = false;

  constructor(
    app: App,
    private readonly item: Countdown | undefined,
    private readonly saveChange: (change: CountdownChange) => Promise<void>,
    private readonly onDismiss: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    const item = this.item;
    this.modalEl.addClass("cs-countdown-editor");
    this.setTitle(item ? "编辑倒计时" : "添加倒计时");
    const form = this.contentEl.createEl("form");
    form.noValidate = true;
    const fields = form.createDiv({ cls: "cs-countdown-fields" });
    const nameLabel = fields.createEl("label", { text: "事项名称" });
    const title = nameLabel.createEl("input", {
      type: "text", placeholder: "例如，博士论文交稿", attr: { autocomplete: "off" },
    });
    title.value = item?.title ?? "";
    const dateLabel = fields.createEl("label", { text: "截止日期" });
    const date = dateLabel.createEl("input", { type: "date" });
    date.min = "0001-01-01";
    date.max = "9999-12-31";
    date.value = item?.date ?? "";
    const hint = fields.createDiv({ cls: "cs-countdown-hint", attr: { "aria-live": "polite" } });
    const describeDate = () => {
      const days = daysLeft(date.value);
      hint.setText(!Number.isFinite(days) ? "按自然日计算，截止当天显示「今天」。"
        : days === 0 ? "今天到期" : days > 0 ? "还有 " + dayText(days) : dayText(days));
    };
    date.oninput = describeDate;
    describeDate();

    const confirmation = form.createEl("p", { cls: "cs-countdown-confirm" });
    confirmation.hidden = true;
    const controls = form.createDiv({ cls: "cs-countdown-controls" });
    const remove = controls.createEl("button", { attr: { type: "button" }, text: "删除", cls: "cs-countdown-remove" });
    const cancel = controls.createEl("button", { attr: { type: "button" }, text: "取消" });
    const submit = controls.createEl("button", {
      attr: { type: "submit" }, cls: "mod-cta", text: item ? "保存" : "添加",
    });
    remove.hidden = !item;
    let confirming = false;
    const confirmDeletion = (active: boolean) => {
      if (!item) return;
      confirming = active;
      this.setTitle(active ? "删除倒计时" : "编辑倒计时");
      confirmation.setText("确定删除「" + item.title + "」的倒计时吗？");
      confirmation.hidden = !active;
      fields.hidden = active;
      remove.hidden = active;
      submit.setText(active ? "确认删除" : "保存");
      submit.toggleClass("mod-warning", active);
      submit.toggleClass("mod-cta", !active);
      if (active) cancel.focus();
      else title.focus();
    };
    remove.onclick = () => confirmDeletion(true);
    cancel.onclick = () => confirming ? confirmDeletion(false) : this.close();

    const persist = async (change: CountdownChange) => {
      if (this.saving) return;
      this.saving = true;
      const inputs = [title, date, remove, cancel, submit];
      for (const input of inputs) input.disabled = true;
      try {
        await this.saveChange(change);
        this.close();
      } catch (error) {
        new Notice(error instanceof Error ? error.message : "倒计时保存失败，请重试。");
      } finally {
        this.saving = false;
        for (const input of inputs) input.disabled = false;
      }
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (confirming && item) {
        void persist({ type: "delete", id: item.id });
        return;
      }
      if (!title.value.trim()) {
        new Notice("请输入事项名称。");
        title.focus();
        return;
      }
      if (!Number.isFinite(daysLeft(date.value))) {
        new Notice("请选择有效的截止日期。");
        date.focus();
        return;
      }
      const draft = { title: title.value.trim(), date: date.value };
      void persist(item ? { type: "edit", id: item.id, ...draft } : { type: "add", ...draft });
    };
    title.focus();
  }

  onClose(): void {
    this.contentEl.empty();
    this.onDismiss();
  }
}
