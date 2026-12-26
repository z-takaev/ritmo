import type { CoinOperation } from "../coins/ledger";
import {
  habitStats,
  scheduleFor,
  pauseAt,
  trackingStart,
  type Habit,
} from "../habits/model";
import { addDays, localDate, parseDate, weekDates } from "../tasks/dates";

export type PeriodKind = "week" | "month";
export type Period = { from: string; to: string };
export type ActivityTask = {
  title?: string;
  xp?: number;
  id: number;
  scheduledDate: string | null;
  completedAt: string | null;
};
export type StatisticsHabit = Habit & { deletedAt: string | null };
export type StatisticsSnapshot = {
  experience?: number;
  tasks: ActivityTask[];
  habits: StatisticsHabit[];
  habitExperience?: { date: string; habitId: number; xp: number }[];
  purchases?: string[];
  operations: Pick<CoinOperation, "kind" | "amount" | "createdAt">[];
};
export function periodFor(date: string, kind: PeriodKind): Period {
  if (kind === "week") {
    const dates = weekDates(date);
    return { from: dates[0], to: dates[6] };
  }
  const start = parseDate(date);
  start.setDate(1);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1, 0);
  return { from: localDate(start), to: localDate(end) };
}
export function shiftPeriod(
  date: string,
  kind: PeriodKind,
  direction: -1 | 1,
): string {
  const period = periodFor(date, kind);
  return direction === -1 ? addDays(period.from, -1) : addDays(period.to, 1);
}
function timestampDate(timestamp: string): string {
  return localDate(new Date(timestamp));
}
function percent(completed: number, total: number): number {
  return total ? Math.round((completed / total) * 100) : 0;
}
export function calculateStatistics(
  snapshot: StatisticsSnapshot,
  period: Period,
  today: string,
  options: { includeStreaks?: boolean } = {},
) {
  const end = period.to < today ? period.to : today;
  const days: {
    date: string;
    tasks: number;
    habits: number;
    plannedTasks: number;
    doneTasks: number;
    plannedHabits: number;
  }[] = [];
  const taskCounts = new Map<string, number>();
  const taskPlan = new Map<string, { total: number; completed: number }>();
  for (const task of snapshot.tasks) {
    const completedDate = task.completedAt
      ? timestampDate(task.completedAt)
      : null;
    if (completedDate)
      taskCounts.set(completedDate, (taskCounts.get(completedDate) ?? 0) + 1);
    if (task.scheduledDate) {
      const group = taskPlan.get(task.scheduledDate) ?? {
        total: 0,
        completed: 0,
      };
      group.total++;
      if (completedDate && completedDate <= end) group.completed++;
      taskPlan.set(task.scheduledDate, group);
    }
  }
  const preparedHabits = snapshot.habits.map((habit) => ({
    habit,
    start: trackingStart(habit),
    deletedDate: habit.deletedAt ? timestampDate(habit.deletedAt) : null,
    marks: new Map(
      habit.marks.map((mark) => [
        mark.date,
        mark.count ?? (mark.completed ? 1 : 0),
      ]),
    ),
  }));
  for (let date = period.from; date <= period.to; date = addDays(date, 1)) {
    const included = date <= end;
    const weekday = parseDate(date).getDay();
    const plannedHabits = included
      ? preparedHabits.filter(
          (entry) =>
            date >= entry.start &&
            !pauseAt(entry.habit, date) &&
            (!entry.deletedDate || date <= entry.deletedDate) &&
            (entry.marks.has(date) ||
              scheduleFor(entry.habit, date).includes(weekday)),
        )
      : [];
    days.push({
      date,
      tasks: included ? (taskCounts.get(date) ?? 0) : 0,
      habits: plannedHabits.reduce(
        (total, entry) => total + (entry.marks.get(date) ?? 0),
        0,
      ),
      plannedTasks: included ? (taskPlan.get(date)?.total ?? 0) : 0,
      doneTasks: included ? (taskPlan.get(date)?.completed ?? 0) : 0,
      plannedHabits: plannedHabits.length,
    });
  }
  const sum = (
    key: "tasks" | "habits" | "plannedTasks" | "doneTasks" | "plannedHabits",
  ) => days.reduce((total, day) => total + day[key], 0);
  const plannedTasks = sum("plannedTasks");
  const doneTasks = sum("doneTasks");
  const plannedHabits = sum("plannedHabits");
  const doneHabits = sum("habits");
  const operations = snapshot.operations.filter((operation) => {
    const date = timestampDate(operation.createdAt);
    return (
      date >= period.from &&
      date <= end &&
      (operation.kind === "earn" || operation.kind === "reversal")
    );
  });
  const earned = operations.reduce(
    (total, operation) => total + operation.amount,
    0,
  );
  const streaks = (options.includeStreaks === false ? [] : snapshot.habits)
    .filter(
      (habit) => !habit.deletedAt && habit.schedules[0]?.effectiveFrom <= today,
    )
    .map((habit) => ({
      id: habit.id,
      title: habit.title,
      ...habitStats(habit, today),
    }));
  return {
    days,
    taskCompletions: sum("tasks"),
    doneTasks,
    plannedTasks,
    taskPercent: percent(doneTasks, plannedTasks),
    doneHabits,
    plannedHabits,
    habitPercent: percent(doneHabits, plannedHabits),
    earned,
    earnedBeforeReversals: operations
      .filter((operation) => operation.kind === "earn")
      .reduce((total, operation) => total + operation.amount, 0),
    reversals: operations
      .filter((operation) => operation.kind === "reversal")
      .reduce((total, operation) => total + operation.amount, 0),
    activeDays: days.filter((day) => day.tasks + day.habits > 0).length,
    streaks,
  };
}
