import type { Text } from "@codemirror/state";
import type { Tree } from "@lezer/common";

type Span = { from: number; to: number };

/** 区分自动识别的邮箱和显式链接。Markdown 的 (name@example.org) 也可能是内部笔记路径。 */
export function isEmailTarget(target: string, explicit = false): boolean {
  const value = target.trim().replace(/^</, "");
  if (/^mailto:/i.test(value)) return true;
  // 中文标点或斜线分隔的多个邮箱有时会被识别为一个 url 节点。
  return !explicit && !/^[a-z][a-z0-9+.-]*:/i.test(value) && /^[^@/\s?#]+@\S+/.test(value);
}

/** 松开与按下鼠标左键仍可选字，点击本身（包括 Command 点击）一律拦截。 */
export function shouldBlockEmailEvent(event: MouseEvent): boolean {
  const selecting = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey;
  const pressOrRelease = event.type.endsWith("down") || event.type.endsWith("up");
  return !(selecting && pressOrRelease);
}

const referenceCache = new WeakMap<Tree, Set<string>>();
const referencePattern = /^\s*\[([^\]]+)\]:\s*<?mailto:/i;

/** 只在视口出现引用链接时解析定义，同一语法树滚动时复用结果。 */
function emailReferences(doc: Text, tree: Tree): Set<string> {
  const cached = referenceCache.get(tree);
  if (cached) return cached;
  const ids = new Set<string>();
  tree.iterate({
    enter({ name, from, to }) {
      if (name !== "HyperMD-footnote") return;
      const match = referencePattern.exec(doc.sliceString(from, to));
      if (match) ids.add(match[1].trim().toLowerCase());
    },
  });
  referenceCache.set(tree, ids);
  return ids;
}

/** 只标记邮箱及其标签。代码、双链和普通链接使用 Obsidian 原来的语法和交互。 */
export function emailSpans(doc: Text, tree: Tree, viewport: Span): Span[] {
  const spans: Span[] = [];
  let labelStart = -1;
  tree.iterate({
    ...viewport,
    enter({ name, from, to }) {
      if (name === "HyperMD-footnote" && referencePattern.test(doc.sliceString(from, to))) {
        spans.push({ from, to });
        return false;
      }
      if (name.includes("formatting-link_") && doc.sliceString(from, to) === "[") {
        labelStart = from;
        return;
      }
      if (name.includes("formatting")) return;

      const isReference = name.includes("hmd-footref2") || name.includes("hmd-barelink");
      if (!isReference && name !== "url" && !name.endsWith("_url")) return;
      const value = doc.sliceString(from, to);
      const isDestination = name.split("_").includes("string");
      if (isReference) {
        if (name.includes("hmd-footnote")) return;
        if (!emailReferences(doc, tree).has(value.trim().toLowerCase())) return;
      } else if (!isEmailTarget(value, isDestination)) {
        return;
      }

      // 覆盖 [标签](mailto:...) 的整段语法，包含实时预览下的外链图标。
      if ((isReference || isDestination) && labelStart >= 0) {
        spans.push({ from: labelStart, to: Math.min(to + 1, doc.length) });
        labelStart = -1;
      } else if (from > 0 && doc.sliceString(from - 1, from) === "<" && doc.sliceString(to, to + 1) === ">") {
        spans.push({ from: from - 1, to: to + 1 });
      } else {
        spans.push({ from, to });
      }
    },
  });
  return spans;
}
