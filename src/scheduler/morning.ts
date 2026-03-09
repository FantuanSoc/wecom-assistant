import { Cron } from "croner";
import { config } from "../config.js";
import { formatTodoList, getTodayTodos } from "../store/todos.js";
import { sendTextMessage } from "../wecom/client.js";
import { todayInTz } from "../utils/date.js";

export async function pushMorningSummary(): Promise<void> {
  const date = todayInTz(config.tz);
  const todos = getTodayTodos();
  const message = `早安，今日清单如下:\n\n${formatTodoList(date, todos)}`;
  await sendTextMessage(config.wecom.ownerUserId, message);
}

export function startMorningPush(): void {
  if (!config.enableMorningPush) return;

  new Cron(
    "0 9 * * *",
    {
      timezone: config.tz,
      protect: true
    },
    async () => {
      try {
        await pushMorningSummary();
      } catch (err) {
        console.error("[scheduler] morning push failed", err);
      }
    }
  );

  console.log(`[scheduler] morning push enabled at 09:00 (${config.tz})`);
}
