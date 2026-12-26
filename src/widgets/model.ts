import { addDays, localDate } from "../tasks/dates";
import { completionCount, isScheduled, type Habit } from "../habits/model";
import type { Task } from "../tasks/model";
import type { ThemePreference } from "../settings/repository";
import { TaskRepository, type TaskDatabase } from "../tasks/repository";
import { HabitRepository } from "../habits/repository";

type WidgetRow = { id: number; title: string; count: number; repeat: boolean };
type WidgetCommand = {
  date: string;
  kind: "tasks" | "habits";
  id: number;
  count: number;
  key: string;
};
function plan(
  items: WidgetRow[],
  kind: WidgetCommand["kind"],
  date: string,
  revision: string,
) {
  const pending = items.filter((item) => !item.count);
  const done = items.length - pending.length;
  const rows = [...pending, ...items.filter((item) => item.count > 0)]
    .slice(0, 6)
    .map((item) => {
      const command: WidgetCommand = {
        date,
        kind,
        id: item.id,
        count: item.count,
        key: ["widget", revision, kind, date, item.id, item.count].join(":"),
      };
      return {
        ...item,
        title: item.title.slice(0, 150),
        command: JSON.stringify(command),
      };
    });
  return { total: items.length, done, rows };
}
export function widgetData(
  tasks: Task[],
  habits: Habit[],
  theme: ThemePreference,
  balance: number,
  today: string,
  revision: string,
) {
  const days: Record<
    string,
    { tasks: ReturnType<typeof plan>; habits: ReturnType<typeof plan> }
  > = {};
  const grouped = new Map<string, WidgetRow[]>();
  const end = addDays(today, 35);
  for (const task of tasks) {
    const date = task.scheduledDate;
    if (!date || date < today || date > end) continue;
    const rows = grouped.get(date) ?? [];
    rows.push({
      id: task.id,
      title: task.title,
      count: task.completedAt ? 1 : 0,
      repeat: false,
    });
    grouped.set(date, rows);
  }
  const upcoming = habits.map((habit) => ({
    ...habit,
    marks: habit.marks.filter((mark) => mark.date >= today && mark.date <= end),
  }));
  // Android может обновлять дату без запуска JS и доступа к базе в фоне.
  for (let date = today; date <= end; date = addDays(date, 1)) {
    const planned = upcoming
      .filter((h) => isScheduled(h, date))
      .map((h) => ({
        id: h.id,
        title: h.title,
        count: completionCount(h, date),
        repeat: !!h.repeatable,
      }));
    days[date] = {
      tasks: plan(grouped.get(date) ?? [], "tasks", date, revision),
      habits: plan(planned, "habits", date, revision),
    };
  }
  return { theme, balance, days };
}
export async function markFromWidget(
  db: TaskDatabase,
  json: string,
  today = localDate(),
) {
  const { date, kind, id, count, key } = JSON.parse(json) as WidgetCommand;
  if (
    date !== today ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    typeof key !== "string" ||
    !key.startsWith("widget:")
  )
    throw new Error("Обновите виджет.");
  if (kind === "tasks" && count === 0) {
    const result = await new TaskRepository(db).recordCompletion(
      id,
      true,
      undefined,
      today,
    );
    return result.changed;
  }
  if (kind === "habits")
    return new HabitRepository(db).setCount(
      id,
      date,
      count + 1,
      count,
      key,
      today,
    );
  throw new Error("Неизвестное действие виджета.");
}
