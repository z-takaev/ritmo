import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { applyMigrations, SCHEMA_VERSION } from "../src/database/migrations";
import { dayProgress, filterTasks, type TaskInput } from "../src/tasks/model";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

const input: TaskInput = {
  title: "Прочитать главу",
  description: "",
  scheduledDate: "2026-11-29",
};

test("Обновление базы этапа 1 сохраняет её данные и добавляет задачи", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    native.exec(`CREATE TABLE app_metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      INSERT INTO app_metadata VALUES ('created_at', '2026-11-28T21:00:00.000Z');
      PRAGMA user_version = 1;`);
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    await repository.create(input);
    assert.equal((await repository.list()).length, 1);
    assert.equal(
      native
        .prepare("SELECT value FROM app_metadata WHERE key = 'created_at'")
        .get()?.value,
      "2026-11-28T21:00:00.000Z",
    );
    assert.equal(
      native.prepare("PRAGMA user_version").get()?.user_version,
      SCHEMA_VERSION,
    );
  } finally {
    native.close();
  }
});

test("Создание, редактирование, перенос, снятие даты и удаление сохраняются после открытия файла", async () => {
  const directory = mkdtempSync(path.join(process.cwd(), ".migration-test-"));
  const filename = path.join(directory, "tasks.db");
  let database = openTestDatabase(filename);
  try {
    await applyMigrations(database.adapter);
    let repository = new TaskRepository(database.adapter);
    await repository.create({
      ...input,
      title: "  Книга 'SQL'  ",
      description: "  Заметка  ",
    });
    const original = (await repository.list())[0];
    assert.equal(original.title, "Книга 'SQL'");
    assert.equal(original.description, "Заметка");
    assert.equal(original.completedAt, null);
    await repository.update(original.id, {
      ...input,
      title: "Перенесено",
      scheduledDate: "2026-12-01",
    });
    database.native.close();
    database = openTestDatabase(filename);
    await applyMigrations(database.adapter);
    repository = new TaskRepository(database.adapter);
    const restored = (await repository.list())[0];
    assert.equal(restored.title, "Перенесено");
    assert.equal(restored.scheduledDate, "2026-12-01");
    assert.equal(restored.createdAt, original.createdAt);
    await repository.setCompleted(restored.id, true);
    const completedAt = (await repository.list())[0].completedAt;
    database.native.close();
    database = openTestDatabase(filename);
    await applyMigrations(database.adapter);
    repository = new TaskRepository(database.adapter);
    assert.equal((await repository.list())[0].completedAt, completedAt);
    await repository.setCompleted(restored.id, false);
    await repository.update(restored.id, { ...input, scheduledDate: null });
    assert.equal((await repository.list())[0].scheduledDate, null);
    await repository.delete(restored.id);
    assert.deepEqual(await repository.list(), []);
    await assert.rejects(repository.update(restored.id, input), /не найдена/);
    database.native.close();
    database = openTestDatabase(filename);
    await applyMigrations(database.adapter);
    assert.deepEqual(await new TaskRepository(database.adapter).list(), []);
  } finally {
    database.native.close();
    rmSync(directory, { recursive: true });
  }
});

test("Пустое название и несуществующая дата не попадают в базу", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    await assert.rejects(
      repository.create({ ...input, title: " \n " }),
      /название/,
    );
    await assert.rejects(
      repository.create({ ...input, scheduledDate: "2026-02-30" }),
      /дата/,
    );
    await assert.rejects(
      repository.create({ ...input, scheduledDate: "2026-11-29T00:00:00Z" }),
      /дата/,
    );
    assert.deepEqual(await repository.list(), []);
    await repository.create(input);
    const task = (await repository.list())[0];
    await assert.rejects(
      repository.update(task.id, { ...input, title: "" }),
      /название/,
    );
    assert.equal((await repository.list())[0].title, input.title);
  } finally {
    native.close();
  }
});

test("Повторное выполнение и отмена идемпотентны; редактирование не сбрасывает выполнение", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    await repository.create(input);
    const id = (await repository.list())[0].id;
    await repository.setCompleted(id, true);
    const completed = (await repository.list())[0];
    assert.ok(
      completed.completedAt &&
        Number.isFinite(Date.parse(completed.completedAt)),
    );
    // Значение из прошлого позволяет проверить сохранение исходного timestamp без таймеров.
    const originalTimestamp = "2026-11-28T10:00:00.000Z";
    native
      .prepare("UPDATE tasks SET completed_at = ?, updated_at = ? WHERE id = ?")
      .run(originalTimestamp, originalTimestamp, id);
    await repository.setCompleted(id, true);
    assert.equal((await repository.list())[0].completedAt, originalTimestamp);
    assert.equal((await repository.list())[0].updatedAt, originalTimestamp);
    await repository.update(id, {
      ...input,
      scheduledDate: "2026-11-28",
    });
    assert.equal((await repository.list())[0].completedAt, originalTimestamp);
    await repository.setCompleted(id, false);
    const undone = (await repository.list())[0];
    assert.equal(undone.completedAt, null);
    await repository.setCompleted(id, false);
    assert.deepEqual((await repository.list())[0], undone);
    await repository.setCompleted(id, true);
    assert.ok((await repository.list())[0].completedAt);
    assert.equal((await repository.list()).length, 1);
  } finally {
    native.close();
  }
});

test("Фильтры разделяют даты и статусы; прошлая дата доступна для выполнения", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    for (const [title, date] of [
      ["Вчера", "2026-11-28"],
      ["Сегодня", "2026-11-29"],
      ["Завтра", "2026-11-30"],
      ["Без даты", null],
    ] as const) {
      await repository.create({ ...input, title, scheduledDate: date });
    }
    let tasks = await repository.list();
    const today = "2026-11-29";
    assert.deepEqual(
      filterTasks(tasks, "overdue", today).map((task) => task.title),
      ["Вчера"],
    );
    assert.deepEqual(
      filterTasks(tasks, "upcoming", today).map((task) => task.title),
      ["Сегодня", "Завтра"],
    );
    assert.deepEqual(
      filterTasks(tasks, "undated", today).map((task) => task.title),
      ["Без даты"],
    );
    assert.equal(filterTasks(tasks, "completed", today).length, 0);
    assert.equal(filterTasks(tasks, "all", today).length, 4);
    const previous = tasks.find((task) => task.title === "Вчера")!;
    await repository.setCompleted(previous.id, true);
    tasks = await repository.list();
    assert.equal(filterTasks(tasks, "overdue", today).length, 0);
    assert.equal(filterTasks(tasks, "completed", today)[0].id, previous.id);
    assert.deepEqual(dayProgress(tasks, "2026-11-28"), {
      completed: 1,
      total: 1,
      percent: 100,
    });
    assert.deepEqual(dayProgress(tasks, "2026-11-29"), {
      completed: 0,
      total: 1,
      percent: 0,
    });
    assert.deepEqual(dayProgress(tasks, "2026-12-01"), {
      completed: 0,
      total: 0,
      percent: 0,
    });
    await repository.update(previous.id, {
      ...input,
      title: "Перенесена",
      scheduledDate: today,
    });
    assert.deepEqual(dayProgress(await repository.list(), today), {
      completed: 1,
      total: 2,
      percent: 50,
    });
  } finally {
    native.close();
  }
});
