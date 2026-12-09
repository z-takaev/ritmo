import { localDate, parseDate } from "./dates";
import type { Task } from "./model";

// Сохраняем номер дня, ограничивая его длиной следующего месяца.
export function shiftCalendarMonth(value: string, direction: -1 | 1): string {
  const date = parseDate(value);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + direction);
  const last = new Date(date);
  last.setMonth(last.getMonth() + 1);
  last.setDate(0);
  date.setDate(Math.min(day, last.getDate()));
  const result = localDate(date);
  return /^\d{4}-/.test(result) && date.getFullYear() >= 1 ? result : value;
}

export function calendarTasksByDate(
  tasks: readonly Task[],
): Map<string, Task[]> {
  const days = new Map<string, Task[]>();
  for (const task of tasks) {
    if (task.scheduledDate === null) continue;
    const planned = days.get(task.scheduledDate) ?? [];
    planned.push(task);
    days.set(task.scheduledDate, planned);
  }
  for (const planned of days.values()) {
    planned.sort(
      (first, second) =>
        Number(first.completedAt !== null) -
          Number(second.completedAt !== null) ||
        first.sortOrder - second.sortOrder ||
        first.id - second.id,
    );
  }
  return days;
}

export function calendarTaskCount(count: number): string {
  const lastTwo = count % 100;
  const last = count % 10;
  const word =
    lastTwo >= 11 && lastTwo <= 14
      ? "задач"
      : last === 1
        ? "задача"
        : last >= 2 && last <= 4
          ? "задачи"
          : "задач";
  return `${count} ${word}`;
}
