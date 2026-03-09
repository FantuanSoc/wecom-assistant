import { addTodo, deleteTodo, formatTodoList, getTodos, getTodayTodos, toggleTodo } from "../store/todos.js";
import { config } from "../config.js";
import { parseRelativeDate, todayInTz } from "../utils/date.js";

function parseId(text: string): number | null {
  const matched = text.match(/(\d+)/);
  if (!matched) return null;
  return Number(matched[1]);
}

function parseDateFromText(text: string): string {
  const explicit = text.match(/(20\d{2}-\d{2}-\d{2})/);
  if (explicit) return explicit[1];
  return parseRelativeDate(text, config.tz);
}

export function handleCommand(rawText: string): string {
  const text = rawText.trim();

  if (text === "帮助" || text === "help") {
    return [
      "可用指令:",
      "1) 加待办 明天 跟财务确认合同",
      "2) 今天待办 / 明天待办 / 2026-03-10 待办",
      "3) 完成 12",
      "4) 删除 12"
    ].join("\n");
  }

  if (text.startsWith("加待办") || text.startsWith("添加待办")) {
    const content = text.replace(/^添加?待办\s*/, "").trim();
    if (!content) return "请补充待办内容，例如：加待办 明天 跟客户开会";

    const date = parseDateFromText(content);
    const contentCleaned = content
      .replace(/今天|明天|后天|昨天/g, "")
      .replace(/20\d{2}-\d{2}-\d{2}/g, "")
      .trim();
    const id = addTodo(contentCleaned || content, "work", date);
    return `已添加待办 #${id}\n日期: ${date}\n内容: ${contentCleaned || content}`;
  }

  if (text.includes("待办") || text.startsWith("看看")) {
    const date = parseDateFromText(text);
    const isTodayHint = /今天|今日/.test(text);
    const todos = isTodayHint ? getTodayTodos() : getTodos(date);
    return formatTodoList(isTodayHint ? todayInTz(config.tz) : date, todos);
  }

  if (text.startsWith("完成") || text.startsWith("勾选")) {
    const id = parseId(text);
    if (!id) return "请提供待办 ID，例如：完成 3";
    const ok = toggleTodo(id);
    return ok ? `已切换待办 #${id} 状态` : `没找到待办 #${id}`;
  }

  if (text.startsWith("删除")) {
    const id = parseId(text);
    if (!id) return "请提供待办 ID，例如：删除 3";
    const ok = deleteTodo(id);
    return ok ? `已删除待办 #${id}` : `没找到待办 #${id}`;
  }

  return "我先按待办助手工作。输入“帮助”可查看指令。";
}
