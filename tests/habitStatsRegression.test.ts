import assert from "node:assert/strict";
import { test } from "node:test";

import { habitStats, type Habit } from "../src/habits/model";
import { addDays, parseDate } from "../src/tasks/dates";

// Простой обход календаря — независимый эталон для ускоренного расчёта.
function calendarStats(habit: Habit, today: string) {
  const marks = new Map(habit.marks.map((mark) => [mark.date, mark.completed]));
  const start = habit.marks.reduce(
    (first, mark) => (mark.date < first ? mark.date : first),
    habit.createdDate,
  );
  let total = 0;
  let completed = 0;
  let current = 0;
  let best = 0;
  for (let date = start; date <= today; date = addDays(date, 1)) {
    const schedule = habit.schedules.findLast(
      (entry) => entry.effectiveFrom <= date,
    );
    if (
      !marks.has(date) &&
      !schedule?.weekdays.includes(parseDate(date).getDay())
    )
      continue;
    total++;
    if (marks.get(date)) {
      completed++;
      current++;
      best = Math.max(best, current);
    } else if (date < today) current = 0;
  }
  return {
    completed,
    total,
    percent: total ? Math.round((completed / total) * 100) : 0,
    current,
    best,
  };
}

test("Серии совпадают с календарным расчётом при сменах расписания, отменах и задних датах", () => {
  let seed = 193;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (const first of [
    "1969-11-01",
    "2024-02-01",
    "2026-03-01",
    "2026-10-01",
  ]) {
    for (let example = 0; example < 60; example++) {
      const habit: Habit = {
        id: 1,
        title: "Проверка серии",
        difficulty: "medium",
        rewardOverride: null,
        repeatable: true,
        createdDate: addDays(first, 10),
        schedules: Array.from({ length: 5 }, (_, index) => ({
          effectiveFrom:
            index === 0 ? "0001-01-01" : addDays(first, index * 20),
          weekdays: Array.from({ length: 7 }, (_, day) => day).filter(
            () => random() < 0.5,
          ),
        })),
        marks: [],
      };
      for (let day = 0; day < 120; day++) {
        if (random() > 0.7) continue;
        const completed = random() < 0.8;
        habit.marks.push({
          date: addDays(first, day),
          completed,
          count: completed ? 3 : 0,
        });
      }
      habit.marks.reverse();
      const before = structuredClone(habit);
      for (const offset of [0, 29, 59, 90, 119]) {
        const today = addDays(first, offset);
        assert.deepEqual(
          habitStats(habit, today),
          calendarStats(habit, today),
          `${first}, пример ${example}, ${today}`,
        );
      }
      assert.deepEqual(habit, before, "Расчёт не изменяет исходные данные");
    }
  }
});

test("Серии учитывают только отметки при пустом расписании и не добавляют будущие дни", () => {
  const habit: Habit = {
    id: 1,
    title: "Без расписания",
    difficulty: "low",
    rewardOverride: 0,
    createdDate: "2026-12-10",
    schedules: [],
    marks: [
      { date: "2026-12-01", completed: true },
      { date: "2026-12-02", completed: false },
      { date: "2026-12-03", completed: true },
      { date: "2026-12-20", completed: true },
    ],
  };
  for (const today of [
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-15",
    "2026-12-20",
  ])
    assert.deepEqual(habitStats(habit, today), calendarStats(habit, today));
  assert.deepEqual(
    habitStats({ ...habit, marks: [] }, "2026-12-01"),
    calendarStats({ ...habit, marks: [] }, "2026-12-01"),
  );
});
