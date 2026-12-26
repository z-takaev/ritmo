import assert from "node:assert/strict";
import { test } from "node:test";

import { applyMigrations } from "../src/database/migrations";
import { habitDetails, nextScheduledDate } from "../src/habits/details";
import { unrestrictedStart, type Habit } from "../src/habits/model";
import { HabitRepository, readHabitEarnings } from "../src/habits/repository";
import { addDays, localDate } from "../src/tasks/dates";
import { openTestDatabase } from "./sqlite";

const habit: Habit = {
  id: 1,
  title: "Чтение",
  createdDate: "2026-12-14",
  difficulty: "medium",
  rewardOverride: null,
  repeatable: true,
  schedules: [{ effectiveFrom: "2026-12-14", weekdays: [1, 3, 5] }],
  marks: [],
};

test("Календарь учитывает смену расписания, будущие даты и снятые отметки", () => {
  const details = habitDetails(
    {
      ...habit,
      schedules: [
        ...habit.schedules,
        { effectiveFrom: "2026-12-21", weekdays: [2, 4] },
      ],
      marks: [
        { date: "2026-12-14", completed: true },
        { date: "2026-12-16", completed: false },
      ],
    },
    "2026-12-22",
  );
  assert.equal(details.dayStatus("2026-12-11"), "beforeStart");
  assert.equal(details.dayStatus("2026-12-14"), "done");
  assert.equal(details.dayStatus("2026-12-16"), "missed");
  assert.equal(details.dayStatus("2026-12-18"), "missed");
  assert.equal(details.dayStatus("2026-12-21"), "off");
  assert.equal(details.dayStatus("2026-12-22"), "planned");
  assert.equal(details.dayStatus("2026-12-24"), "planned");
  assert.equal(details.dayStatus("2026-12-25"), "off");
});

test("Повторы увеличивают число выполнений, а дни с отметками и серия считаются отдельно", () => {
  const details = habitDetails(
    {
      ...habit,
      marks: [
        { date: "2026-12-14", completed: true, count: 3 },
        { date: "2026-12-16", completed: true },
        { date: "2026-12-18", completed: true, count: 3 },
        { date: "2026-12-21", completed: false },
      ],
    },
    "2026-12-21",
  );
  assert.equal(details.completions, 7);
  assert.equal(details.completed, 3);
  assert.equal(details.current, 3);
  assert.deepEqual(
    details.bestDays.map((day) => day.label),
    ["Пн", "Пт"],
  );
  assert.deepEqual(habitDetails(habit, "2026-12-21").bestDays, []);
});

test("Ближайшая дата учитывает отложенный старт и будущее расписание", () => {
  assert.equal(nextScheduledDate(habit, "2025-01-01"), "2026-12-14");
  assert.equal(
    nextScheduledDate(
      {
        ...habit,
        schedules: [
          ...habit.schedules,
          { effectiveFrom: "2026-12-21", weekdays: [0] },
        ],
      },
      "2026-12-20",
    ),
    "2026-12-27",
  );
});

test("У старой привычки начало определяется с учётом отметок до создания", () => {
  const details = habitDetails(
    {
      ...habit,
      schedules: [{ effectiveFrom: unrestrictedStart, weekdays: [1] }],
      marks: [{ date: "2026-12-07", completed: true }],
    },
    "2026-12-21",
  );
  assert.equal(details.start, "2026-12-07");
  assert.equal(details.dayStatus("2026-12-07"), "done");
});

test("Монеты и XP одной привычки учитывают фактические награды, повторы, отмену и восстановление", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new HabitRepository(adapter);
    const input = {
      title: habit.title,
      repeatable: true,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      difficulty: "medium" as const,
      rewardOverride: 7,
    };
    await repository.create(input);
    await repository.create(input);
    const [{ id }, other] = await repository.list();
    const today = localDate();
    const totals = () => readHabitEarnings(adapter, id);
    await repository.setCount(other.id, today, 1, 0, "other");
    assert.deepEqual({ ...(await totals()) }, { coins: 0, xp: 0 });
    await repository.setCount(id, today, 1, 0, "first");
    await repository.setCount(id, today, 1, 0, "first");
    await repository.update(
      id,
      { ...input, difficulty: "high", rewardOverride: 0 },
      addDays(today, 1),
    );
    await repository.setCount(id, today, 2, 1, "second");
    assert.deepEqual({ ...(await totals()) }, { coins: 7, xp: 30 });
    await repository.setCount(id, today, 1, 2, "undo-second");
    await repository.remove(id);
    await repository.restore(id);
    assert.deepEqual({ ...(await totals()) }, { coins: 7, xp: 10 });
    await repository.setCount(id, today, 0, 1, "undo-first");
    assert.deepEqual({ ...(await totals()) }, { coins: 0, xp: 0 });
  } finally {
    native.close();
  }
});
