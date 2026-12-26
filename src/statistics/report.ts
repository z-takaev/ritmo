import { habitStats } from "../habits/model";
import { addDays, localDate } from "../tasks/dates";
import {
  calculateStatistics,
  periodFor,
  type StatisticsSnapshot,
} from "./model";

export function activityReport(
  snapshot: StatisticsSnapshot,
  date: string,
  mode: "week" | "day",
  today: string,
) {
  const period =
    mode === "week" ? periodFor(date, "week") : { from: date, to: date };
  const end = period.to > today ? today : period.to;
  const included = (value: string) => value >= period.from && value <= end;
  const timestampIncluded = (timestamp: string) =>
    included(localDate(new Date(timestamp)));
  const stats = calculateStatistics(snapshot, period, today, {
    includeStreaks: false,
  });
  const tasks = snapshot.tasks.filter(
    (task) => task.completedAt && timestampIncluded(task.completedAt),
  );
  const habits = snapshot.habits.flatMap((habit) => {
    const removed = habit.deletedAt
      ? localDate(new Date(habit.deletedAt))
      : null;
    const count = habit.marks.reduce(
      (sum, mark) =>
        sum +
        (mark.completed &&
        included(mark.date) &&
        (!removed || removed >= mark.date)
          ? (mark.count ?? 1)
          : 0),
      0,
    );
    return count ? [{ id: habit.id, title: habit.title, count }] : [];
  });
  const active = new Set(habits.map((item) => item.id));
  const xp =
    tasks.reduce((total, t) => total + (t.xp ?? 0), 0) +
    (snapshot.habitExperience ?? []).reduce(
      (total, mark) =>
        total + (active.has(mark.habitId) && included(mark.date) ? mark.xp : 0),
      0,
    );
  const peak = Math.max(0, ...stats.days.map((day) => day.tasks + day.habits));
  const records =
    mode === "week"
      ? snapshot.habits.filter((habit) => {
          if (!active.has(habit.id)) return false;
          const before = habitStats(habit, addDays(period.from, -1)).best;
          return before > 0 && habitStats(habit, end).best > before;
        })
      : [];
  return {
    from: period.from,
    end,
    stats,
    tasks,
    habits,
    xp,
    records,
    purchases: snapshot.purchases?.filter(timestampIncluded).length ?? 0,
    bestDays: peak
      ? stats.days.filter((day) => day.tasks + day.habits === peak)
      : [],
  };
}
