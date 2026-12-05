import { addDays, localDate, parseDate } from "../tasks/dates";
import {
  dayProgress,
  difficultyLabels,
  type Difficulty,
  type Task,
} from "../tasks/model";

export type HabitInput = {
  repeatable?: boolean;
  title: string;
  weekdays: number[];
  difficulty: Difficulty;
  rewardOverride: number | null;
};
export type HabitSchedule = { effectiveFrom: string; weekdays: number[] };
export type HabitMark = { date: string; completed: boolean; count?: number };
export type Habit = {
  sortOrder?: number;
  repeatable?: boolean;
  id: number;
  title: string;
  difficulty: Difficulty;
  rewardOverride: number | null;
  createdDate: string;
  schedules: HabitSchedule[];
  marks: HabitMark[];
};
export const weekdays = [
  { value: 1, label: "Пн" },
  { value: 2, label: "Вт" },
  { value: 3, label: "Ср" },
  { value: 4, label: "Чт" },
  { value: 5, label: "Пт" },
  { value: 6, label: "Сб" },
  { value: 0, label: "Вс" },
];

export function validateHabit(input: HabitInput): HabitInput {
  if (input.repeatable !== undefined && typeof input.repeatable !== "boolean")
    throw new Error("Некорректный тип привычки.");
  const title = input.title.trim();
  if (!title) throw new Error("Введите название привычки.");
  if (
    !input.weekdays.length ||
    input.weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  ) {
    throw new Error("Выберите хотя бы один день недели.");
  }
  if (!Object.hasOwn(difficultyLabels, input.difficulty))
    throw new Error("Некорректная сложность.");
  if (
    input.rewardOverride !== null &&
    (!Number.isSafeInteger(input.rewardOverride) || input.rewardOverride < 0)
  ) {
    throw new Error("Награда должна быть целым неотрицательным числом.");
  }
  return {
    ...input,
    title,
    weekdays: [...new Set(input.weekdays)].sort((a, b) => a - b),
  };
}

export function scheduleFor(habit: Habit, date: string): number[] {
  let result: number[] = [];
  for (const schedule of habit.schedules) {
    if (schedule.effectiveFrom <= date) result = schedule.weekdays;
  }
  return result;
}
export function completionCount(habit: Habit, date: string): number {
  const mark = habit.marks.find((entry) => entry.date === date);
  return mark?.count ?? (mark?.completed ? 1 : 0);
}
export function isCompleted(habit: Habit, date: string): boolean {
  return habit.marks.some((mark) => mark.date === date && mark.completed);
}
export function isScheduled(habit: Habit, date: string): boolean {
  return (
    habit.marks.some((mark) => mark.date === date) ||
    scheduleFor(habit, date).includes(parseDate(date).getDay())
  );
}
export function habitsForDate(habits: Habit[], date: string): Habit[] {
  return habits.filter((habit) => isScheduled(habit, date));
}

function ordinal(date: string): number {
  return Math.floor(Date.parse(`${date}T12:00:00Z`) / 86_400_000);
}
function countWeekdays(from: string, to: string, days: number[]): number {
  if (from > to) return 0;
  const length = ordinal(to) - ordinal(from) + 1;
  let result = Math.floor(length / 7) * days.length;
  const start = parseDate(from).getDay();
  for (let offset = 0; offset < length % 7; offset++)
    if (days.includes((start + offset) % 7)) result++;
  return result;
}
export function countPlanned(habit: Habit, from: string, to: string): number {
  const end = to;
  if (from > end) return 0;
  let result = 0;
  for (let index = 0; index < habit.schedules.length; index++) {
    const schedule = habit.schedules[index];
    const next = habit.schedules[index + 1];
    const start = schedule.effectiveFrom > from ? schedule.effectiveFrom : from;
    const until =
      next && next.effectiveFrom <= end ? addDays(next.effectiveFrom, -1) : end;
    result += countWeekdays(start, until, schedule.weekdays);
  }
  for (const mark of habit.marks) {
    if (
      mark.date >= from &&
      mark.date <= end &&
      !scheduleFor(habit, mark.date).includes(parseDate(mark.date).getDay())
    )
      result++;
  }
  return result;
}
export function trackingStart(habit: Habit): string {
  return habit.marks.reduce(
    (date, mark) => (mark.date < date ? mark.date : date),
    habit.createdDate,
  );
}

export function habitStats(habit: Habit, today = localDate()) {
  const end = today;
  const start = trackingStart(habit);
  const completed = habit.marks
    .filter((mark) => mark.completed && mark.date <= end)
    .map((mark) => mark.date)
    .sort();
  const total = countPlanned(habit, start, end);
  const scheduleOnly = { ...habit, marks: [] };
  const overrides = habit.marks.filter(
    (mark) =>
      !scheduleFor(habit, mark.date).includes(parseDate(mark.date).getDay()),
  );
  const intervalCount = (from: string, to: string) =>
    countPlanned(scheduleOnly, from, to) +
    overrides.filter((mark) => mark.date >= from && mark.date <= to).length;
  let best = 0;
  let chain = 0;
  let previous: string | null = null;
  for (const date of completed) {
    chain = previous && intervalCount(previous, date) === 2 ? chain + 1 : 1;
    best = Math.max(best, chain);
    previous = date;
  }
  const gap = previous ? intervalCount(addDays(previous, 1), end) : 0;
  const pendingToday =
    end === today && isScheduled(habit, today) && !isCompleted(habit, today)
      ? 1
      : 0;
  const current = previous && gap <= pendingToday ? chain : 0;
  return {
    completed: completed.length,
    total,
    percent: total ? Math.round((completed.length / total) * 100) : 0,
    current,
    best,
  };
}

export function dailyProgress(
  tasks: readonly Task[],
  habits: Habit[],
  date: string,
) {
  const taskProgress = dayProgress(tasks, date);
  const planned = habitsForDate(habits, date);
  const total = taskProgress.total + planned.length;
  const completed =
    taskProgress.completed +
    planned.filter((habit) => isCompleted(habit, date)).length;
  return {
    total,
    completed,
    percent: total ? Math.round((completed / total) * 100) : 0,
  };
}
