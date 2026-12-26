import { addDays, localDate, parseDate } from "../tasks/dates";
import {
  dayProgress,
  difficultyLabels,
  type Difficulty,
  type Task,
} from "../tasks/model";

export const unrestrictedStart = "0001-01-01";
export type HabitInput = {
  startDate?: string;
  repeatable?: boolean;
  title: string;
  weekdays: number[];
  difficulty: Difficulty;
  rewardOverride: number | null;
};
export type HabitSchedule = { effectiveFrom: string; weekdays: number[] };
export type HabitMark = { date: string; completed: boolean; count?: number };
export type HabitPause = { start: string; resume: string | null };
export type Habit = {
  pauses?: HabitPause[];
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
  if (input.startDate !== undefined) parseDate(input.startDate);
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
export function pauseAt(habit: Habit, date: string) {
  return habit.pauses?.find(
    (pause) =>
      pause.start <= date && (pause.resume === null || date < pause.resume),
  );
}

export function activeOrPendingPause(habit: Habit, today: string) {
  return habit.pauses?.find(({ resume }) => resume === null || resume > today);
}

// Для расчёта серий пауза эквивалентна расписанию без занятий.
// Исходные дни недели сохраняются для формы и будущих изменений.
function effectivePlan(habit: Habit): Habit {
  if (!habit.pauses?.length) return habit;
  const dates = new Set(habit.schedules.map((item) => item.effectiveFrom));
  for (const { start, resume } of habit.pauses) {
    dates.add(start);
    if (resume !== null) dates.add(resume);
  }
  return {
    ...habit,
    schedules: [...dates].sort().map((effectiveFrom) => ({
      effectiveFrom,
      weekdays: pauseAt(habit, effectiveFrom)
        ? []
        : scheduleFor(habit, effectiveFrom),
    })),
    marks: habit.marks.filter((mark) => !pauseAt(habit, mark.date)),
  };
}
export function isScheduled(habit: Habit, date: string): boolean {
  if (pauseAt(habit, date)) return false;
  if (date < habit.schedules[0]?.effectiveFrom) return false;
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
  if (from < habit.schedules[0]?.effectiveFrom)
    from = habit.schedules[0].effectiveFrom;
  habit = effectivePlan(habit);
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
  const first = habit.schedules[0]?.effectiveFrom;
  if (first && first !== unrestrictedStart) return first;
  return habit.marks.reduce(
    (date, mark) => (mark.date < date ? mark.date : date),
    habit.createdDate,
  );
}

function upperBound(values: readonly number[], value: number): number {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (values[middle] <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}

function countOrdinalWeekdays(
  from: number,
  to: number,
  days: number[],
): number {
  if (from > to) return 0;
  const length = to - from + 1;
  let result = Math.floor(length / 7) * days.length;
  // 1970-01-01 — четверг; нормализация нужна для дат до Unix epoch.
  const weekday = (((from + 4) % 7) + 7) % 7;
  for (let offset = 0; offset < length % 7; offset++)
    if (days.includes((weekday + offset) % 7)) result++;
  return result;
}

// Префиксные суммы позволяют проверять разрывы серии без повторного
// обхода всей истории расписаний и отметок для каждого выполненного дня.
function plannedCounter(habit: Habit): (day: number) => number {
  const starts = habit.schedules.map((schedule) =>
    ordinal(schedule.effectiveFrom),
  );
  const totals = [0];
  for (let index = 1; index < starts.length; index++) {
    totals[index] =
      totals[index - 1] +
      countOrdinalWeekdays(
        starts[index - 1],
        starts[index] - 1,
        habit.schedules[index - 1].weekdays,
      );
  }
  const overrides = habit.marks
    .filter(
      (mark) =>
        !scheduleFor(habit, mark.date).includes(parseDate(mark.date).getDay()),
    )
    .map((mark) => ordinal(mark.date))
    .sort((a, b) => a - b);
  return (day) => {
    const index = upperBound(starts, day) - 1;
    const scheduled =
      index < 0
        ? 0
        : totals[index] +
          countOrdinalWeekdays(
            starts[index],
            day,
            habit.schedules[index].weekdays,
          );
    return scheduled + upperBound(overrides, day);
  };
}

export function habitStats(habit: Habit, today = localDate()) {
  const end = ordinal(today);
  const countThrough = plannedCounter(effectivePlan(habit));
  const completed = habit.marks
    .filter((mark) => mark.completed && mark.date <= today)
    .map((mark) => ordinal(mark.date))
    .sort((a, b) => a - b);
  const start = ordinal(trackingStart(habit));
  const total = start > end ? 0 : countThrough(end) - countThrough(start - 1);
  let best = 0;
  let chain = 0;
  let previous: number | null = null;
  for (const date of completed) {
    chain =
      previous !== null && countThrough(date) - countThrough(previous - 1) === 2
        ? chain + 1
        : 1;
    best = Math.max(best, chain);
    previous = date;
  }
  const gap =
    previous !== null ? countThrough(end) - countThrough(previous) : 0;
  const pendingToday =
    isScheduled(habit, today) && !isCompleted(habit, today) ? 1 : 0;
  const current = previous !== null && gap <= pendingToday ? chain : 0;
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
