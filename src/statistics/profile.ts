import { addDays } from "../tasks/dates";
import {
  calculateStatistics,
  periodFor,
  type Period,
  type PeriodKind,
  type StatisticsSnapshot,
} from "./model";

export function calculateProfileStatistics(
  snapshot: StatisticsSnapshot,
  period: Period,
  today: string,
  kind: PeriodKind,
) {
  const current = calculateStatistics(snapshot, period, today);
  const elapsedDays = current.days.filter((day) => day.date <= today);
  const previousPeriod = periodFor(addDays(period.from, -1), kind);
  const partial = period.to > today;
  // Compare an unfinished week/month with the same elapsed calendar days.
  // A shorter previous month is capped at its last day.
  if (partial) {
    const matchingEnd = addDays(
      previousPeriod.from,
      Math.max(0, elapsedDays.length - 1),
    );
    if (matchingEnd < previousPeriod.to) previousPeriod.to = matchingEnd;
  }
  const previous = calculateStatistics(snapshot, previousPeriod, today, {
    includeStreaks: false,
  });
  const completions = current.taskCompletions + current.doneHabits;
  const maximum = Math.max(
    0,
    ...elapsedDays.map((day) => day.tasks + day.habits),
  );
  const bestDays = maximum
    ? elapsedDays.filter((day) => day.tasks + day.habits === maximum)
    : [];
  const streaks = [...current.streaks].sort(
    (first, second) =>
      second.current - first.current ||
      second.best - first.best ||
      first.id - second.id,
  );
  return {
    current,
    previous,
    previousPeriod,
    partial,
    elapsedDays: elapsedDays.length,
    completions,
    dailyAverage: elapsedDays.length ? completions / elapsedDays.length : 0,
    bestDays,
    streaks,
  };
}
