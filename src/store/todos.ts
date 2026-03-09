import { db } from "./db.js";
import { todayInTz } from "../utils/date.js";
import { config } from "../config.js";

export type Todo = {
  id: number;
  text: string;
  done: number;
  type: "work" | "life";
  date: string;
  created_at: string;
};

export function getTodos(date: string): Todo[] {
  return db
    .prepare("SELECT * FROM todos WHERE date = ? ORDER BY done ASC, id ASC")
    .all(date) as Todo[];
}

export function getTodayTodos(): Todo[] {
  return getTodos(todayInTz(config.tz));
}

export function addTodo(text: string, type: "work" | "life" = "work", date?: string): number {
  const finalDate = date ?? todayInTz(config.tz);
  const result = db
    .prepare("INSERT INTO todos(text, type, date) VALUES(?, ?, ?)")
    .run(text.trim(), type, finalDate);

  return Number(result.lastInsertRowid);
}

export function toggleTodo(id: number): boolean {
  const exists = db.prepare("SELECT id FROM todos WHERE id = ?").get(id);
  if (!exists) return false;

  db.prepare("UPDATE todos SET done = CASE WHEN done = 1 THEN 0 ELSE 1 END WHERE id = ?").run(id);
  return true;
}

export function deleteTodo(id: number): boolean {
  const result = db.prepare("DELETE FROM todos WHERE id = ?").run(id);
  return result.changes > 0;
}

export function formatTodoList(date: string, todos: Todo[]): string {
  if (todos.length === 0) return `📭 ${date} 没有待办`;

  const lines = todos.map((t) => `${t.done ? "[x]" : "[ ]"} #${t.id} ${t.text}`);
  return [`🗓️ ${date} 待办`, ...lines].join("\n");
}
