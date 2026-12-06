import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateProfileStatistics } from "../src/statistics/profile";
import {
  periodFor,
  type StatisticsSnapshot,
  type StatisticsHabit,
} from "../src/statistics/model";
import { parseDate } from "../src/tasks/dates";

const empty: StatisticsSnapshot = { tasks: [], habits: [], operations: [] };
const completed = (id: number, date: string) => ({
  id,
  scheduledDate: null,
  completedAt: parseDate(date).toISOString(),
});

test("Текущая неполная неделя сравнивается с теми же днями предыдущей, будущие отметки исключены", () => {
  const today = "2026-12-02";
  const profile = calculateProfileStatistics(
    {
      ...empty,
      tasks: [
        completed(1, "2026-11-23"),
        completed(2, "2026-11-25"),
        completed(3, "2026-11-26"),
        completed(4, "2026-12-01"),
        completed(5, "2026-12-03"),
      ],
    },
    periodFor(today, "week"),
    today,
    "week",
  );
  assert.deepEqual(profile.previousPeriod, {
    from: "2026-11-23",
    to: "2026-11-25",
  });
  assert.equal(profile.current.taskCompletions, 1);
  assert.equal(profile.previous.taskCompletions, 2);
  assert.equal(profile.elapsedDays, 3);
  assert.equal(profile.dailyAverage, 1 / 3);
  assert.equal(profile.bestDays[0].date, "2026-12-01");
});

test("Сравнение неполного месяца обрезает короткий февраль, прошлый полный месяц сравнивается целиком", () => {
  const today = "2026-03-30";
  const profile = calculateProfileStatistics(
    empty,
    periodFor(today, "month"),
    today,
    "month",
  );
  assert.deepEqual(profile.previousPeriod, {
    from: "2026-02-01",
    to: "2026-02-28",
  });
  assert.equal(profile.elapsedDays, 30);
  assert.equal(profile.partial, true);
  const historical = calculateProfileStatistics(
    empty,
    periodFor("2026-02-12", "month"),
    today,
    "month",
  );
  assert.deepEqual(historical.previousPeriod, {
    from: "2026-01-01",
    to: "2026-01-31",
  });
  assert.equal(historical.partial, false);
  assert.equal(historical.elapsedDays, 28);
  const leap = calculateProfileStatistics(
    empty,
    periodFor("2028-03-30", "month"),
    "2028-03-30",
    "month",
  );
  assert.equal(leap.previousPeriod.to, "2028-02-29");
});

test("Пустой профиль не назначает лучший день и не делит на ноль", () => {
  const profile = calculateProfileStatistics(
    empty,
    periodFor("2027-01-01", "week"),
    "2027-01-01",
    "week",
  );
  assert.deepEqual(profile.bestDays, []);
  assert.equal(profile.dailyAverage, 0);
  assert.equal(profile.completions, 0);
  assert.deepEqual(profile.streaks, []);
  assert.deepEqual(profile.previousPeriod, {
    from: "2026-12-21",
    to: "2026-12-25",
  });
});

test("Сводка учитывает каждое выполнение привычки, равные лучшие дни и чистый заработок без покупок и возвратов", () => {
  const today = "2026-12-06";
  const habit: StatisticsHabit = {
    id: 1,
    title: "Читать",
    difficulty: "medium",
    rewardOverride: null,
    repeatable: true,
    createdDate: "2026-12-01",
    deletedAt: null,
    schedules: [
      { effectiveFrom: "0001-01-01", weekdays: [0, 1, 2, 3, 4, 5, 6] },
    ],
    marks: [
      { date: "2026-12-05", completed: true, count: 3 },
      { date: today, completed: true, count: 2 },
    ],
  };
  const at = parseDate(today).toISOString();
  const profile = calculateProfileStatistics(
    {
      tasks: [completed(1, today)],
      habits: [
        habit,
        { ...habit, id: 2, title: "Удалённая", marks: [], deletedAt: at },
      ],
      operations: [
        { kind: "earn", amount: 10, createdAt: at },
        { kind: "reversal", amount: -20, createdAt: at },
        { kind: "refund", amount: 100, createdAt: at },
        { kind: "spend", amount: -100, createdAt: at },
        { kind: "adjustment", amount: 1000, createdAt: at },
      ],
    },
    periodFor(today, "week"),
    today,
    "week",
  );
  assert.equal(profile.completions, 6);
  assert.equal(profile.current.activeDays, 2);
  assert.equal(profile.dailyAverage, 6 / 7);
  assert.deepEqual(
    profile.bestDays.map((day) => day.date),
    ["2026-12-05", today],
  );
  assert.equal(profile.current.earned, -10);
  assert.equal(profile.current.earnedBeforeReversals, 10);
  assert.equal(profile.current.reversals, -20);
  assert.deepEqual(
    profile.streaks.map((habit) => habit.id),
    [1],
  );
  assert.equal(profile.streaks[0].current, 2);
});

test("Серии отсортированы по текущей длине, а не порядку создания; прошлый период не меняет дату серий", () => {
  const base: StatisticsHabit = {
    id: 1,
    title: "Раз в день",
    difficulty: "low",
    rewardOverride: null,
    createdDate: "2026-11-01",
    deletedAt: null,
    schedules: [
      { effectiveFrom: "0001-01-01", weekdays: [0, 1, 2, 3, 4, 5, 6] },
    ],
    marks: [{ date: "2026-12-06", completed: true }],
  };
  const profile = calculateProfileStatistics(
    {
      ...empty,
      habits: [
        base,
        {
          ...base,
          id: 2,
          marks: [
            { date: "2026-12-05", completed: true },
            { date: "2026-12-06", completed: true },
          ],
        },
      ],
    },
    periodFor("2026-11-15", "month"),
    "2026-12-06",
    "month",
  );
  assert.deepEqual(
    profile.streaks.map((habit) => [habit.id, habit.current]),
    [
      [2, 2],
      [1, 1],
    ],
  );
  assert.equal(profile.current.doneHabits, 0);
});
