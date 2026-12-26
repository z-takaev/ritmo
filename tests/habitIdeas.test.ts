import assert from "node:assert/strict";
import { test } from "node:test";

import { applyMigrations } from "../src/database/migrations";
import {
  ideaCategories,
  ideaSchedule,
  ideaSections,
} from "../src/habits/ideas";
import { HabitRepository, readHabitEarnings } from "../src/habits/repository";
import { openTestDatabase } from "./sqlite";

test("Подборка для старта не дублирует строки, фильтры включают и стартовые идеи", () => {
  const sections = ideaSections("Все");
  const all = sections.flatMap((section) => section.items);
  assert.equal(ideaCategories.length, 9);
  assert.equal(all.length, 50);
  assert.equal(new Set(all.map((idea) => idea.title)).size, all.length);
  assert.equal(sections[0].title, "Для лёгкого старта");
  assert.deepEqual(
    sections[0].items.map((idea) => idea.title),
    [
      "Выпить стакан воды",
      "Читать 10 минут",
      "Сделать утреннюю зарядку",
      "Прогуляться 20 минут",
      "Заправить кровать",
      "Составить план на день",
    ],
  );
  assert.deepEqual(
    sections.slice(1).map((section) => section.title),
    ideaCategories,
  );
  for (const category of ideaCategories) {
    const [section] = ideaSections(category);
    assert.ok(section.items.length > 0);
    assert.deepEqual(
      new Set(section.items),
      new Set(all.filter((idea) => idea.category === category)),
    );
  }
});

test("Повторные отметки включены только для пяти согласованных шаблонов", () => {
  const all = ideaSections("Все").flatMap((section) => section.items);
  assert.deepEqual(
    new Set(all.filter((idea) => idea.repeatable).map((idea) => idea.title)),
    new Set([
      "Выпить стакан воды",
      "Почистить зубы",
      "Поработать 25 минут без отвлечений",
      "Сделать перерыв от работы",
      "Сделать дыхательное упражнение",
    ]),
  );
});

test("Подпись расписания показывает дни в порядке календаря", () => {
  assert.equal(ideaSchedule([0, 1, 2, 3, 4, 5, 6]), "Ежедневно");
  assert.equal(ideaSchedule([1, 2, 3, 4, 5]), "По будням");
  assert.equal(ideaSchedule([0, 1, 2, 3, 4]), "Пн, Вт, Ср, Чт, Вс");
  assert.equal(ideaSchedule([1, 3, 5]), "Пн, Ср, Пт");
});

test("Каждая идея сохраняется как обычная привычка без отметок и начислений", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new HabitRepository(adapter);
    const startDate = "2026-12-26";
    const ideas = ideaSections("Все").flatMap((section) => section.items);
    for (const idea of ideas) {
      await repository.create(
        {
          title: idea.title,
          weekdays: [...idea.weekdays],
          difficulty: idea.difficulty,
          repeatable: idea.repeatable ?? false,
          startDate,
          rewardOverride: null,
        },
        startDate,
      );
    }
    const saved = await repository.list();
    assert.equal(saved.length, ideas.length);
    for (const idea of ideas) {
      const habit = saved.find((row) => row.title === idea.title);
      assert.ok(habit);
      assert.equal(habit.rewardOverride, null);
      assert.equal(habit.difficulty, idea.difficulty);
      assert.equal(habit.repeatable, idea.repeatable ?? false);
      assert.deepEqual(habit.schedules, [
        { effectiveFrom: startDate, weekdays: [...idea.weekdays].sort() },
      ]);
      assert.deepEqual(habit.marks, []);
      assert.deepEqual(
        { ...(await readHabitEarnings(adapter, habit.id)) },
        { coins: 0, xp: 0 },
      );
    }
  } finally {
    native.close();
  }
});
