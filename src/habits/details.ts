import { addDays, parseDate } from "../tasks/dates";
import {
  habitStats,
  pauseAt,
  scheduleFor,
  trackingStart,
  weekdays,
  type Habit,
} from "./model";

export type HabitDay = "done" | "missed" | "planned" | "off" | "beforeStart";

export function habitDetails(habit: Habit, today: string) {
  const start = trackingStart(habit);
  const marks = new Map(habit.marks.map((mark) => [mark.date, mark]));
  const counts = Array<number>(7).fill(0);
  let completions = 0;
  for (const mark of marks.values()) {
    if (!mark.completed || mark.date > today) continue;
    const count = mark.count ?? 1;
    completions += count;
    counts[parseDate(mark.date).getDay()] += count;
  }
  const max = Math.max(...counts);
  const bestDays = max
    ? weekdays.filter((day) => counts[day.value] === max)
    : [];
  function dayStatus(date: string): HabitDay {
    if (date < start) return "beforeStart";
    const mark = marks.get(date);
    if (pauseAt(habit, date)) return "off";
    if (mark?.completed) return "done";
    if (!mark && !scheduleFor(habit, date).includes(parseDate(date).getDay()))
      return "off";
    return date < today ? "missed" : "planned";
  }

  return {
    ...habitStats(habit, today),
    start,
    completions,
    bestDays,
    dayStatus,
  };
}

export function nextScheduledDate(habit: Habit, today: string): string | null {
  const tomorrow = addDays(today, 1);
  const start = habit.schedules[0].effectiveFrom;
  let date = start > tomorrow ? start : tomorrow;
  // Каждое расписание содержит хотя бы один день недели.
  while (true) {
    const pause = pauseAt(habit, date);
    if (pause) {
      if (pause.resume === null) return null;
      date = pause.resume;
    } else if (scheduleFor(habit, date).includes(parseDate(date).getDay())) {
      return date;
    } else {
      date = addDays(date, 1);
    }
  }
}
