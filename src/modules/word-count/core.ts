import { parser, Strikethrough, Table, TaskList } from "@lezer/markdown";

const markdown = parser.configure([Table, Strikethrough, TaskList]);
const skip = new Set([
  "FencedCode", "CodeBlock", "Image", "URL", "LinkTitle", "LinkLabel", "LinkReference",
  "Autolink", "Comment", "HorizontalRule", "ProcessingInstruction", "HardBreak",
]);
const marks = new Set([
  "EmphasisMark", "StrikethroughMark", "LinkMark", "QuoteMark", "HeaderMark",
  "CodeMark", "HTMLTag", "ListMark", "TaskMarker",
]);

function wikiText(match: string, target: string): string {
  if (match.startsWith("!")) return " ";
  const bar = target.indexOf("|");
  if (bar >= 0) return target.slice(bar + 1);
  const [path, heading] = target.split("#");
  const name = path.slice(path.lastIndexOf("/") + 1);
  if (/\.[a-z][a-z0-9]{1,6}$/i.test(name) && !/\.md$/i.test(name)) return " ";
  return [name.replace(/\.md$/i, ""), heading].filter(Boolean).join(" ");
}

// 只解析源文档。不要调用渲染器、执行代码块或展开其他文档。
function visibleText(source: string): string {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
    .replace(/^---[ \t]*\n(?:.*\n)*?(?:---|\.\.\.)[ \t]*(?:\n|$)/, "")
    .replace(/!?\[\[([^[\]\n]+)\]\]/g, wikiText)
    .replace(/^([ \t]*>+[ \t]*)\[![\w-]+\][+-]?/gm, "$1")
    .replace(/\[\^[^\]\n]+\]:?/g, "")
    .replace(/(?:^|[ \t])\^[\w-]+[ \t]*$/gm, "");
  const parts: string[] = [];
  let cursor = 0;
  markdown.parse(text).iterate({
    enter(token) {
      const { name, from, to } = token;
      if (from < cursor) return false;
      // 整段跳过隐藏目标，让紧跟链接文字的英文标点仍与单词相连。
      if (name === "LinkMark" && text[from] === "]") {
        const parent = token.node.parent;
        if (parent?.name === "Link") {
          parts.push(text.slice(cursor, from));
          cursor = parent.to;
          return false;
        }
      }
      if (name === "CommentBlock" || name === "HTMLBlock") {
        // HTML 注释结束后，同一行可能还有正文。
        parts.push(text.slice(cursor, from), text.slice(from, to)
          .replace(/<!--[\s\S]*?(?:-->|$)/g, " ").replace(/<[^>]+>/g, " "));
      } else if (name === "Entity" || name === "TableDelimiter" || skip.has(name) || marks.has(name)) {
        parts.push(text.slice(cursor, from), marks.has(name) ? "" : " ");
      } else {
        return;
      }
      cursor = to;
      return false;
    },
  });
  parts.push(text.slice(cursor));
  return parts.join("").replace(/%%[\s\S]*?%%/g, " ");
}

// 按 Word 状态栏的字数估算。中日韩文字及常见中文标点逐字计，
// 非中文片段保留词内的连字符、撇号、小数点及百分号。
const eastAsian = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}、。〈〉《》「」『』【】〔〕（）［］｛｝，．：；？！“”‘’…—]/u;
const wordPart = /[\p{L}\p{N}\p{Extended_Pictographic}]/u;
const punctuation = /[,.!?:;]/;

export function countWords(text: string): number {
  let count = 0;
  let inWord = false;
  for (const char of text.replace(/([a-z])’(?=[a-z])/gi, "$1'")) {
    if (eastAsian.test(char)) {
      count++;
      inWord = false;
    } else if (/\s/u.test(char)) {
      inWord = false;
    } else if (!inWord && (wordPart.test(char) || punctuation.test(char))) {
      count++;
      inWord = true;
    }
  }
  return count;
}

export function countMarkdown(source: string): number {
  return countWords(visibleText(source));
}
