import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { sortTasksByDate } from "../src/tasks/model";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

test("все задачи: старые даты первыми, без даты в конце, внутри даты прежний порядок; сохранённый порядок не меняется", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new TaskRepository(database.adapter);
    for (const [title, scheduledDate] of [
      ["Без даты", null],
      ["Будущая", "2027-01-01"],
      ["Вчера", "2026-12-08"],
      ["Сегодня 1", "2026-12-09"],
      ["Сегодня 2", "2026-12-09"],
    ])
      await repository.create({
        title: title!,
        description: "",
        scheduledDate,
      });
    const tasks = await repository.list();
    const original = structuredClone(tasks);
    assert.deepEqual(
      sortTasksByDate(tasks).map((task) => task.title),
      ["Вчера", "Сегодня 1", "Сегодня 2", "Будущая", "Без даты"],
    );
    assert.deepEqual(tasks, original);
    assert.deepEqual(await repository.list(), original);
    assert.deepEqual(sortTasksByDate([]), []);
  } finally {
    database.native.close();
  }
});
