import { syntaxTree } from "@codemirror/language";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { Component, MarkdownPreviewRenderer, MarkdownView } from "obsidian";
import type ChineseSuperStudioPlugin from "../../main";
import { emailSpans, shouldBlockEmailEvent } from "./core";

const mailto = 'a[href^="mailto:" i]';
const emailSelector = ".cs-email-text, " + mailto;
const mark = Decoration.mark({ class: "cs-email-text", inclusiveEnd: true });

/** 阅读模式只移除链接外层，保留标签里的粗体等格式。 */
function renderAsText(el: HTMLElement): void {
  for (const link of el.querySelectorAll(mailto)) {
    link.replaceWith(...Array.from(link.childNodes));
  }
}

function decorate(view: EditorView): DecorationSet {
  const spans = emailSpans(view.state.doc, syntaxTree(view.state), view.viewport);
  return Decoration.set(spans.map(({ from, to }) => mark.range(from, to)), true);
}

// 捕获阶段早于编辑器原有的链接处理器，也覆盖实时预览中的 HTML 邮件链接。
function blockEmailClick(event: MouseEvent): void {
  const target = event.target as Element | null;
  if (!shouldBlockEmailEvent(event) || !target?.closest?.(emailSelector)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

const mouseEvents = ["click", "auxclick", "mousedown", "mouseup", "pointerdown", "pointerup", "dragstart"] as const;

class EmailView {
  decorations: DecorationSet;

  constructor(private readonly view: EditorView) {
    this.decorations = decorate(view);
    for (const type of mouseEvents) view.dom.addEventListener(type, blockEmailClick, true);
  }

  update(update: ViewUpdate): void {
    if (update.docChanged || update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)) {
      this.decorations = decorate(update.view);
    }
  }

  destroy(): void {
    for (const type of mouseEvents) this.view.dom.removeEventListener(type, blockEmailClick, true);
  }
}

const emailEditor = ViewPlugin.fromClass(EmailView, {
  // 包在原有链接标记外层，使文字、下划线和图标都受同一开关控制。
  provide: (plugin) => EditorView.outerDecorations.of(
    (view) => view.plugin(plugin)?.decorations ?? Decoration.none,
  ),
});

export class PlainEmailModule extends Component {
  constructor(private readonly plugin: ChineseSuperStudioPlugin) {
    super();
  }

  onload(): void {
    this.register(this.plugin.attachEditorExtension([
      EditorView.editorAttributes.of({ class: "cs-plain-emails" }),
      emailEditor,
    ]));
    MarkdownPreviewRenderer.registerPostProcessor(renderAsText);
    this.register(() => {
      MarkdownPreviewRenderer.unregisterPostProcessor(renderAsText);
      this.refreshReadingViews();
    });
    this.refreshReadingViews();
  }

  private refreshReadingViews(): void {
    for (const { view } of this.plugin.app.workspace.getLeavesOfType("markdown")) {
      if (view instanceof MarkdownView && view.getMode() === "preview") {
        view.previewMode.rerender(true);
      }
    }
  }
}
