import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateStatistics,
  periodFor,
  shiftPeriod,
  type StatisticsSnapshot,
  type StatisticsHabit,
} from "../src/statistics/model";
import { applyMigrations } from "../src/database/migrations";
import { HabitRepository } from "../src/habits/repository";
import { StatisticsRepository } from "../src/statistics/repository";
import { openTestDatabase } from "./sqlite";

const today = "2026-11-29";
const week = periodFor(today, "week");
const timestamp = (day: number, hour = 12) =>
  new Date(2026, 10, day, hour).toISOString();
const empty: StatisticsSnapshot = { tasks: [], habits: [], operations: [] };
const habit: StatisticsHabit = {
  id: 1,
  title: "Читать",
  difficulty: "medium",
  rewardOverride: null,
  createdDate: "2026-11-23",
  deletedAt: null,
  schedules: [{ effectiveFrom: "0001-01-01", weekdays: [1, 3, 5] }],
  marks: [
    { date: "2026-11-23", completed: true },
    { date: "2026-11-25", completed: true },
  ],
};

test("Границы недель и месяцев, високосный февраль и переходы года", () => {
  assert.deepEqual(week, { from: "2026-11-23", to: today });
  assert.deepEqual(periodFor("2024-02-12", "month"), {
    from: "2024-02-01",
    to: "2024-02-29",
  });
  assert.deepEqual(periodFor("2026-02-12", "month"), {
    from: "2026-02-01",
    to: "2026-02-28",
  });
  assert.deepEqual(periodFor("2027-01-01", "week"), {
    from: "2026-12-28",
    to: "2027-01-03",
  });
  assert.equal(shiftPeriod("2026-12-31", "month", 1), "2027-01-01");
  assert.equal(shiftPeriod("2027-01-31", "month", -1), "2026-12-31");
});

test("Пустые периоды возвращают нули, будущие дни не входят в план", () => {
  const stats = calculateStatistics(empty, week, today);
  assert.equal(stats.days.length, 7);
  assert.equal(stats.taskPercent, 0);
  assert.equal(stats.habitPercent, 0);
  assert.equal(stats.earned, 0);
  assert.equal(stats.activeDays, 0);
  const future = calculateStatistics(
    {
      ...empty,
      tasks: [{ id: 1, scheduledDate: "2026-11-30", completedAt: null }],
    },
    periodFor(today, "month"),
    today,
  );
  assert.equal(future.plannedTasks, 0);
});

test("Активность задач использует локальное завершение, план — дату; без даты учитывается активность", () => {
  const stats = calculateStatistics(
    {
      ...empty,
      tasks: [
        { id: 1, scheduledDate: "2026-11-23", completedAt: timestamp(24, 0) },
        { id: 2, scheduledDate: null, completedAt: timestamp(23, 23) },
        { id: 3, scheduledDate: "2026-11-24", completedAt: null },
        { id: 4, scheduledDate: "2026-11-23", completedAt: timestamp(30) },
        { id: 5, scheduledDate: "2026-11-30", completedAt: timestamp(29) },
      ],
    },
    week,
    today,
  );
  assert.equal(stats.taskCompletions, 3);
  assert.equal(stats.days[0].tasks, 1);
  assert.equal(stats.days[1].tasks, 1);
  assert.equal(stats.plannedTasks, 3);
  assert.equal(stats.doneTasks, 1);
  assert.equal(stats.taskPercent, 33);
  assert.equal(stats.activeDays, 3);
});

test("Расписания, отметки до создания и отмены корректно учитываются в процентах привычек", () => {
  const changed: StatisticsHabit = {
    ...habit,
    createdDate: "2026-11-25",
    schedules: [
      { effectiveFrom: "0001-01-01", weekdays: [1, 3, 5] },
      { effectiveFrom: "2026-11-26", weekdays: [0] },
    ],
    marks: [
      { date: "2026-11-23", completed: true },
      { date: "2026-11-25", completed: false },
      { date: "2026-11-27", completed: true },
    ],
  };
  const stats = calculateStatistics(
    { ...empty, habits: [changed] },
    week,
    today,
  );
  assert.equal(stats.plannedHabits, 4); // Пн, Ср, сохранённая Пт, Вс.
  assert.equal(stats.doneHabits, 2);
  assert.equal(stats.habitPercent, 50);
  assert.equal(stats.days[0].habits, 1);
  assert.equal(stats.days[2].habits, 0);
  assert.equal(stats.streaks[0].current, 1); // Незавершённое сегодня не обрывает серию.
  assert.equal(stats.streaks[0].best, 1);
});

test("Удалённые привычки сохраняют историю и не создают планы после удаления", () => {
  const stats = calculateStatistics(
    { ...empty, habits: [{ ...habit, deletedAt: timestamp(25) }] },
    week,
    today,
  );
  assert.equal(stats.plannedHabits, 2);
  assert.equal(stats.doneHabits, 2);
  assert.deepEqual(stats.streaks, []);
});

test("Заработок учитывает начисления и компенсации по времени операции, покупки исключены", () => {
  const stats = calculateStatistics(
    {
      ...empty,
      operations: [
        { kind: "earn", amount: 20, createdAt: timestamp(23) },
        { kind: "earn", amount: 5, createdAt: timestamp(24) },
        { kind: "spend", amount: -20, createdAt: timestamp(25) },
        { kind: "reversal", amount: -10, createdAt: timestamp(29) },
        { kind: "earn", amount: 100, createdAt: timestamp(30) },
        { kind: "earn", amount: 100, createdAt: timestamp(22) },
      ],
    },
    week,
    today,
  );
  assert.equal(stats.earned, 15);
  const reversalOnly = calculateStatistics(
    {
      ...empty,
      operations: [{ kind: "reversal", amount: -20, createdAt: timestamp(29) }],
    },
    week,
    today,
  );
  assert.equal(reversalOnly.earned, -20);
});

test("Снимок статистики читает удалённые привычки, отметки и прежние расписания из SQLite", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const habits = new HabitRepository(adapter);
    await habits.create(
      {
        title: "Читать",
        difficulty: "medium",
        rewardOverride: null,
        weekdays: [0, 1, 2, 3, 4, 5, 6],
      },
      today,
    );
    const id = (await habits.list())[0].id;
    await habits.setCompleted(id, "2026-11-23", true, today);
    await habits.remove(id);
    const snapshot = await new StatisticsRepository(adapter).load();
    assert.equal(snapshot.habits.length, 1);
    assert.ok(snapshot.habits[0].deletedAt);
    assert.deepEqual(snapshot.habits[0].marks, [
      { date: "2026-11-23", completed: true },
    ]);
    assert.equal(snapshot.operations[0].amount, 10);
    assert.deepEqual(await habits.list(), []);
  } finally {
    native.close();
  }
});
