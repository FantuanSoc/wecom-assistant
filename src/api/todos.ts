import { Router } from "express";
import { addTodo, deleteTodo, getTodos, toggleTodo } from "../store/todos.js";
import { todayInTz } from "../utils/date.js";
import { config } from "../config.js";

export const todoRouter = Router();

todoRouter.get("/", (req, res) => {
  const date = String(req.query.date ?? todayInTz(config.tz));
  const data = getTodos(date);
  res.json({ date, data });
});

todoRouter.post("/", (req, res) => {
  const { text, type, date } = req.body as { text?: string; type?: "work" | "life"; date?: string };
  if (!text || text.trim() === "") {
    res.status(400).json({ error: "text is required" });
    return;
  }

  const id = addTodo(text, type ?? "work", date);
  res.status(201).json({ id });
});

todoRouter.patch("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "invalid id" });
    return;
  }

  const ok = toggleTodo(id);
  if (!ok) {
    res.status(404).json({ error: "todo not found" });
    return;
  }

  res.json({ ok: true });
});

todoRouter.delete("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "invalid id" });
    return;
  }

  const ok = deleteTodo(id);
  if (!ok) {
    res.status(404).json({ error: "todo not found" });
    return;
  }

  res.json({ ok: true });
});
