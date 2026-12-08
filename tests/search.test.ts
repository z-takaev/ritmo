import assert from "node:assert/strict";
import { test } from "node:test";
import { searchItems } from "../src/search/model";
import { applyMigrations } from "../src/database/migrations";
import { TaskRepository } from "../src/tasks/repository";
import { ProjectRepository } from "../src/projects/repository";
import { HabitRepository } from "../src/habits/repository";
import { GoalRepository } from "../src/goals/repository";
import { openTestDatabase } from "./sqlite";
test("Живой поиск: русский регистр, ё/е, несколько слов, текст и четыре типа; удалённые записи исключены", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const tasks = new TaskRepository(db.adapter),
      projects = new ProjectRepository(db.adapter),
      habits = new HabitRepository(db.adapter),
      goals = new GoalRepository(db.adapter);
    await projects.create({ title: "Дом", color: "#4778D9" });
    await tasks.create({
      title: "Ёлка дома",
      description: "Купить украшения",
      scheduledDate: null,
      checklist: [{ id: "one", title: "Гирлянда", completed: false }],
    });
    await habits.create({
      title: "Зарядка дома",
      difficulty: "low",
      weekdays: [1],
      rewardOverride: null,
    });
    await goals.create({
      title: "Ремонт дома",
      type: "reward",
      reward: "Отдых",
      condition: "Гостиная",
      target: 1,
      progress: 0,
      price: 0,
    });
    const search = async (query: string) =>
      searchItems(
        query,
        await tasks.list(),
        await habits.list(),
        await goals.list(),
        await projects.list(),
      );
    assert.equal((await search("   ")).length, 0);
    assert.equal((await search("ДОМ")).length, 4);
    assert.equal((await search("ЕЛКА украшения"))[0].kind, "task");
    assert.equal((await search("гирлянда"))[0].kind, "task");
    assert.equal((await search("отдых гостиная"))[0].kind, "goal");
    await tasks.setCompleted(1, true);
    assert.equal((await search("ёлка")).length, 1);
    await tasks.delete(1);
    assert.equal((await search("ёлка")).length, 0);
  } finally {
    db.native.close();
  }
});
