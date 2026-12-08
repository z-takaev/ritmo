import { habitStats, type Habit } from "../habits/model";
import type { Task } from "../tasks/model";
import { localDate } from "../tasks/dates";
import type { NotificationEvent } from "./repository";
export function dueNotificationEvents(
  tasks: readonly Task[],
  habits: readonly Habit[],
  started: string,
  now = new Date(),
): NotificationEvent[] {
  const today = localDate(now);
  const events: NotificationEvent[] = [];
  for (const task of tasks) {
    if (task.completedAt || !task.scheduledDate) continue;
    if (task.scheduledDate < today)
      events.push({
        key: `overdue:${task.id}:${task.scheduledDate}`,
        title: "Задача просрочена",
        message: task.title,
        type: "task",
        id: task.id,
        at: now.toISOString(),
      });
    if (task.reminderTime) {
      const at = new Date(
        `${task.scheduledDate}T${task.reminderTime}:00`,
      ).toISOString();
      if (at >= started && at <= now.toISOString())
        events.push({
          key: `reminder:${task.id}:${task.scheduledDate}:${task.reminderTime}`,
          title: "Напоминание о задаче",
          message: task.title,
          type: "task",
          id: task.id,
          at,
        });
    }
  }
  for (const habit of habits) {
    const stats = habitStats(habit, today);
    if (
      [3, 7, 14, 30, 60, 100, 365].includes(stats.current) &&
      habit.marks.some((mark) => mark.date === today && mark.completed)
    )
      events.push({
        key: `streak:${habit.id}:${today}:${stats.current}`,
        title: `Серия привычки: ${stats.current} дн.`,
        message: habit.title,
        type: "habit",
        id: habit.id,
        at: now.toISOString(),
      });
  }
  return events;
}
