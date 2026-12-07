import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { applyMigrations, migrations } from "../src/database/migrations";
import { BackupRepository } from "../src/backup/repository";
import { decodeBackup, encodeBackup } from "../src/backup/model";
import { CoinRepository } from "../src/coins/repository";
import { ProjectRepository } from "../src/projects/repository";
import {
  hexToHsv,
  hsvToHex,
  tasksByProject,
  validateProject,
} from "../src/projects/model";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";
const input = {
  title: "Задача",
  description: "Описание",
  scheduledDate: "2026-12-07",
  checklist: [{ id: "one", title: "Шаг", completed: true }],
  rewardOverride: 17,
};
const hash = async (value: string) =>
  createHash("sha256").update(value).digest("hex");
async function setup() {
  const db = openTestDatabase();
  await applyMigrations(db.adapter);
  return {
    ...db,
    projects: new ProjectRepository(db.adapter),
    tasks: new TaskRepository(db.adapter),
    backup: new BackupRepository(db.adapter),
    coins: new CoinRepository(db.adapter),
  };
}

test("Проект сохраняет свой цвет, порядок, задачи и независимость от дат и монет", async () => {
  const db = await setup();
  try {
    const first = await db.projects.create({
      title: "  Ремонт  ",
      color: "#a1b2c3",
    });
    const second = await db.projects.create({
      title: "Работа",
      color: "#4778D9",
    });
    assert.deepEqual((await db.projects.list())[0], {
      id: first,
      title: "Ремонт",
      color: "#A1B2C3",
      sortOrder: 0,
    });
    await db.tasks.create({ ...input, projectId: first });
    await db.tasks.create({
      ...input,
      title: "Без проекта",
      scheduledDate: null,
    });
    await db.tasks.create({
      ...input,
      title: "Будущая",
      scheduledDate: "2026-12-09",
      projectId: second,
    });
    const [task, undated] = await db.tasks.list();
    await db.tasks.setCompleted(task.id, true);
    const completed = (await db.tasks.list())[0];
    await db.tasks.update(task.id, { ...completed, projectId: second });
    const moved = (await db.tasks.list())[0];
    assert.equal(moved.completedAt, completed.completedAt);
    assert.deepEqual(moved.checklist, input.checklist);
    assert.equal(moved.scheduledDate, input.scheduledDate);
    assert.equal(await db.coins.balance(), 17);
    assert.deepEqual(
      tasksByProject(await db.tasks.list(), null).map((item) => item.id),
      [undated.id],
    );
    assert.equal(tasksByProject(await db.tasks.list(), second).length, 2);
    assert.equal(tasksByProject(await db.tasks.list(), "all").length, 3);
    await db.projects.reorder([second, first]);
    await db.projects.update(first, { title: "Квартира", color: "#123456" });
    assert.deepEqual(
      (await db.projects.list()).map((item) => item.id),
      [second, first],
    );
    await db.tasks.setCompleted(task.id, true);
    assert.equal(await db.coins.balance(), 17);
    await db.tasks.setCompleted(task.id, false);
    assert.equal(await db.coins.balance(), 0);
  } finally {
    db.native.close();
  }
});

test("Удаление проекта сохраняет задачи и журнал, отмена не перезаписывает новые изменения", async () => {
  const db = await setup();
  try {
    const projectId = await db.projects.create({
      title: "Дом",
      color: "#123456",
    });
    for (let index = 0; index < 3; index++)
      await db.tasks.create({ ...input, projectId });
    const [first, second, third] = await db.tasks.list();
    await db.tasks.setCompleted(first.id, true);
    await db.tasks.delete(third.id);
    const removed = await db.projects.remove(projectId);
    assert.deepEqual(await db.projects.list(), []);
    assert.ok((await db.tasks.list()).every((task) => task.projectId === null));
    assert.equal((await db.tasks.list())[0].completedAt !== null, true);
    assert.equal(await db.coins.balance(), 17);
    await assert.rejects(
      db.tasks.create({ ...input, projectId }),
      /недоступен/,
    );
    const other = await db.projects.create({
      title: "Другой",
      color: "#654321",
    });
    await db.tasks.update(second.id, { ...input, projectId: other });
    await db.projects.restore(removed);
    await db.projects.restore(removed);
    assert.equal((await db.tasks.list())[0].projectId, projectId);
    assert.equal((await db.tasks.list())[1].projectId, other);
    await db.tasks.restore(third.id);
    assert.equal((await db.tasks.list())[2].projectId, projectId);
    assert.equal(await db.coins.balance(), 17);
  } finally {
    db.native.close();
  }
});

test("Сбой удаления проекта откатывает проект и все связи задач", async () => {
  const db = await setup();
  try {
    const projectId = await db.projects.create({
      title: "Дом",
      color: "#123456",
    });
    await db.tasks.create({ ...input, projectId });
    db.native.exec(
      "CREATE TRIGGER fail_detach BEFORE UPDATE OF project_id ON tasks BEGIN SELECT RAISE(ABORT, 'Сбой переноса'); END;",
    );
    await assert.rejects(db.projects.remove(projectId), /Сбой переноса/);
    assert.equal((await db.projects.list()).length, 1);
    assert.equal((await db.tasks.list())[0].projectId, projectId);
  } finally {
    db.native.close();
  }
});

test("Копия восстанавливает проекты, цвета, порядок и связи; неверные связи отклоняются без изменений", async () => {
  const source = await setup(),
    target = await setup();
  try {
    const first = await source.projects.create({
      title: "Дом",
      color: "#123456",
    });
    const second = await source.projects.create({
      title: "Работа",
      color: "#ABCDEF",
    });
    await source.projects.reorder([second, first]);
    await source.tasks.create({ ...input, projectId: first });
    const removed = await source.projects.create({
      title: "Удалённый",
      color: "#222222",
    });
    await source.projects.remove(removed);
    const original = await source.backup.exportData();
    const copy = await decodeBackup(await encodeBackup(original, hash), hash);
    await target.backup.restore(copy.data);
    assert.deepEqual(await target.backup.exportData(), original);
    const invalid = structuredClone(original);
    invalid.tasks[0].project_id = removed;
    await assert.rejects(target.backup.restore(invalid));
    assert.deepEqual(await target.backup.exportData(), original);
    invalid.tasks[0].project_id = 9999;
    await assert.rejects(target.backup.restore(invalid));
    invalid.tasks[0].project_id = first;
    invalid.projects[0].color = "red";
    await assert.rejects(target.backup.restore(invalid));
    await target.backup.clear();
    assert.deepEqual(await target.projects.list(), []);
    assert.deepEqual(await target.tasks.list(), []);
  } finally {
    source.native.close();
    target.native.close();
  }
});

test("Миграция 14→15 и импорт копии 14 сохраняют прежние задачи, выполнение и баланс", async () => {
  const legacy = openTestDatabase(),
    target = await setup();
  try {
    legacy.native.exec("PRAGMA foreign_keys = ON");
    for (const migration of migrations.filter((item) => item.version <= 14))
      legacy.native.exec(migration.sql);
    legacy.native.exec("PRAGMA user_version = 14");
    const tasks = new TaskRepository(legacy.adapter);
    await tasks.create(input);
    await tasks.setCompleted(1, true);
    const oldData = await new BackupRepository(legacy.adapter).exportData();
    const data = JSON.parse(JSON.stringify(oldData));
    delete data.projects;
    for (const task of data.tasks) delete task.project_id;
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 14,
      createdAt: new Date().toISOString(),
      data,
    };
    const decoded = await decodeBackup(
      JSON.stringify({
        payload,
        checksum: await hash(JSON.stringify(payload)),
      }),
      hash,
    );
    await target.backup.restore(decoded.data);
    await applyMigrations(legacy.adapter);
    assert.deepEqual(
      await new BackupRepository(legacy.adapter).exportData(),
      await target.backup.exportData(),
    );
    assert.equal((await target.tasks.list())[0].projectId, null);
    assert.equal(await target.coins.balance(), 17);
    await applyMigrations(legacy.adapter);
    assert.equal((await tasks.list()).length, 1);
  } finally {
    legacy.native.close();
    target.native.close();
  }
});

test("Валидация проектов и палитра поддерживают произвольный RGB без потери цвета", async () => {
  assert.throws(
    () => validateProject({ title: " ", color: "#123456" }),
    /название/,
  );
  assert.throws(
    () => validateProject({ title: "Дом", color: "#12FF" }),
    /цвет/,
  );
  for (const color of [
    "#000000",
    "#FFFFFF",
    "#FF0000",
    "#00FF00",
    "#0000FF",
    "#A1B2C3",
    "#4778D9",
  ])
    assert.equal(hsvToHex(...hexToHsv(color)), color);
  assert.equal(hsvToHex(0, 0, 0.5), "#808080");
});
