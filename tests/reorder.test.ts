import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { applyMigrations, migrations } from "../src/database/migrations";
import type { TaskInput } from "../src/tasks/model";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

const input: TaskInput = {
  title: "Задача",
  description: "Описание",
  scheduledDate: "2026-11-29",
};

test("Миграция порядка сохраняет прежнюю сортировку и все данные базы версии 2", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 2))
      native.exec(migration.sql);
    native.exec("PRAGMA user_version = 2");
    const insert =
      native.prepare(`INSERT INTO tasks (title, scheduled_date, priority, completed_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, '2026-11-28T00:00:00Z', '2026-11-28T00:00:00Z')`);
    insert.run("Без даты", null, null, null);
    insert.run("Сегодня низкий", "2026-11-29", "low", null);
    insert.run("Прошлая", "2026-11-28", null, null);
    insert.run("Сегодня высокий", "2026-11-29", "high", null);
    insert.run("Выполненная", "2026-11-27", null, "2026-11-28T00:00:00Z");
    await applyMigrations(adapter);
    const tasks = await new TaskRepository(adapter).list();
    assert.deepEqual(
      tasks.map((task) => task.title),
      [
        "Прошлая",
        "Сегодня высокий",
        "Сегодня низкий",
        "Без даты",
        "Выполненная",
      ],
    );
    assert.deepEqual(
      tasks.map((task) => task.sortOrder),
      [0, 1, 2, 3, 4],
    );
    assert.equal(tasks.at(-1)?.completedAt, "2026-11-28T00:00:00Z");
    assert.equal(
      native.prepare("SELECT priority FROM tasks WHERE id = ?").get(tasks[1].id)
        ?.priority,
      "high",
    );
    assert.equal(Object.hasOwn(tasks[1], "priority"), false);
    assert.equal(tasks[3].scheduledDate, null);
    await applyMigrations(adapter);
    assert.deepEqual(await new TaskRepository(adapter).list(), tasks);
  } finally {
    native.close();
  }
});

test("Порядок подмножества меняется без сдвига скрытых задач и без изменения их полей", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    await repository.create({ ...input, title: "А" });
    await repository.create({
      ...input,
      title: "Б",
      scheduledDate: "2026-11-30",
    });
    await repository.create({ ...input, title: "В" });
    const before = await repository.list();
    await repository.reorder([before[2].id, before[0].id]);
    const after = await repository.list();
    assert.deepEqual(
      after.map((task) => task.title),
      ["В", "Б", "А"],
    );
    assert.deepEqual(after[1], before[1]);
    for (const task of after) {
      const original = before.find((item) => item.id === task.id)!;
      assert.deepEqual({ ...task, sortOrder: original.sortOrder }, original);
    }
    await repository.create({ ...input, title: "Новая" });
    assert.equal((await repository.list()).at(-1)?.title, "Новая");
    await repository.setCompleted(before[2].id, true);
    assert.deepEqual(
      (await repository.list()).map((task) => task.title),
      ["В", "Б", "А", "Новая"],
    );
  } finally {
    native.close();
  }
});

test("Повторный, некорректный или устаревший порядок не повреждает список", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    await repository.create(input);
    await repository.create(input);
    const before = await repository.list();
    const ids = before.map((task) => task.id);
    await repository.reorder(ids);
    assert.deepEqual(await repository.list(), before);
    await assert.rejects(repository.reorder([ids[0], ids[0]]), /Некорректный/);
    await assert.rejects(
      repository.reorder([ids[0], 9999]),
      /Список задач изменился/,
    );
    await assert.rejects(repository.reorder([-1]), /Некорректный/);
    assert.deepEqual(await repository.list(), before);
  } finally {
    native.close();
  }
});

test("Ошибка в середине перестановки откатывает весь порядок", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    for (const title of ["А", "Б", "В"])
      await repository.create({ ...input, title });
    const before = await repository.list();
    native.exec(`CREATE TRIGGER fail_reorder BEFORE UPDATE OF sort_order ON tasks
      WHEN NEW.id = ${before[0].id} AND NEW.sort_order != OLD.sort_order
      BEGIN SELECT RAISE(ABORT, 'Сбой записи порядка'); END;`);
    await assert.rejects(
      repository.reorder(before.map((task) => task.id).reverse()),
      /Сбой записи/,
    );
    assert.deepEqual(await repository.list(), before);
  } finally {
    native.close();
  }
});

test("Порядок сохраняется после закрытия файла; повторная отметка не сообщает о новом выполнении", async () => {
  const directory = mkdtempSync(path.join(process.cwd(), ".migration-test-"));
  const filename = path.join(directory, "order.db");
  let database = openTestDatabase(filename);
  try {
    await applyMigrations(database.adapter);
    let repository = new TaskRepository(database.adapter);
    await repository.create({ ...input, title: "А" });
    await repository.create({ ...input, title: "Б" });
    const ids = (await repository.list()).map((task) => task.id).reverse();
    await repository.reorder(ids);
    assert.equal(await repository.setCompleted(ids[0], true), true);
    assert.equal(await repository.setCompleted(ids[0], true), false);
    database.native.close();
    database = openTestDatabase(filename);
    await applyMigrations(database.adapter);
    repository = new TaskRepository(database.adapter);
    assert.deepEqual(
      (await repository.list()).map((task) => task.id),
      ids,
    );
    assert.equal(await repository.setCompleted(ids[0], true), false);
    assert.equal(await repository.setCompleted(ids[0], false), true);
    assert.equal(await repository.setCompleted(ids[0], false), false);
    assert.equal(await repository.setCompleted(ids[0], true), true);
  } finally {
    database.native.close();
    rmSync(directory, { recursive: true });
  }
});
