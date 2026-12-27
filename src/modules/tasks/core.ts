export interface Task {
  path: string;
  line: number;
  column: number;
  raw: string;
  title: string;
  details: string;
}

interface ListEntry {
  task?: string;
  position: { start: { line: number }; end: { line: number } };
}

export interface TaskRow {
  task: Task;
  date: string | null;
}

/** 只读取 Obsidian 判定为未勾选的列表行，避免把代码块、普通段落当作待办。 */
export function readTasks(path: string, source: string, entries: readonly ListEntry[]): Task[] {
  const lines = source.split(/\r?\n/);
  const tasks: Task[] = [];
  for (const entry of entries) {
    if (entry.task !== " ") continue;
    const { start, end } = entry.position;
    const raw = lines[start.line];
    if (!raw) continue;
    const marker = /^[\s>]*(?:[-+*]|\d+[.)])[ \t]+\[ \]/u.exec(raw);
    if (!marker) continue;
    const first = raw.slice(marker[0].length).trim();
    const extra = lines.slice(start.line + 1, end.line + 1)
      .map(text => text.replace(/^(?:\s*>)*\s*/u, "").trimEnd());
    const details = [first, ...extra].join("\n").trim();
    const title = first || extra.find(text => text.length > 0) || "未命名待办";
    tasks.push({ path, line: start.line, column: marker[0].length - 2, raw, title, details: details || title });
  }
  return tasks;
}

/** 行号或内容变化时停止写入，避免勾选已移到同一行的另一条待办。 */
export function verifyTaskLine(task: Task, line: string | undefined): void {
  if (line !== task.raw || line.slice(task.column - 1, task.column + 2) !== "[ ]") {
    throw new Error("待办内容已变化，请刷新后重试。");
  }
}

/** 保持原来的换行符、缩进和其他标记，只改动复选框内的一个字符。 */
export function completedText(source: string, task: Task): string {
  let start = 0;
  for (let i = 0; i < task.line; i++) {
    const newline = source.indexOf("\n", start);
    if (newline < 0) throw new Error("待办所在行已变化。");
    start = newline + 1;
  }
  const end = source.indexOf("\n", start);
  verifyTaskLine(task, source.slice(start, end === -1 ? undefined : end).replace(/\r$/, ""));
  const offset = start + task.column;
  return source.slice(0, offset) + "x" + source.slice(offset + 1);
}

/** 日记按日期和原文顺序排列，普通笔记只按文件路径和行号排列。 */
export function orderedRows(files: ReadonlyMap<string, readonly Task[]>, dateFor: (path: string) => string | null): TaskRow[] {
  const rows: TaskRow[] = [];
  for (const [path, tasks] of files) {
    const date = dateFor(path);
    for (const task of tasks) rows.push({ task, date });
  }
  return rows.sort((a, b) => {
    if (a.date !== b.date) {
      if (!a.date) return 1;
      if (!b.date) return -1;
      return a.date.localeCompare(b.date);
    }
    return a.task.path.localeCompare(b.task.path, "zh-CN", { numeric: true }) || a.task.line - b.task.line;
  });
}

export function taskSummary(tasks: readonly Task[]): string {
  const titles = tasks.slice(0, 5).map(({ title }) =>
    "☐ " + (title.length > 60 ? title.slice(0, 59) + "…" : title));
  if (tasks.length > 5) titles.push("另有 " + (tasks.length - 5) + " 项");
  return titles.join("\n");
}
