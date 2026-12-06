import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { applyMigrations, migrations } from "../src/database/migrations";
import { decodeBackup, encodeBackup } from "../src/backup/model";
import { BackupRepository } from "../src/backup/repository";
import { CoinRepository } from "../src/coins/repository";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

const input = {
  title: "План поездки",
  description: "  Подготовка к отпуску  ",
  scheduledDate: null,
};
const checklist = [
  { id: "tickets", title: "  Купить билеты  ", completed: true },
  { id: "hotel", title: "Забронировать отель", completed: false },
];
const hash = async (value: string) =>
  createHash("sha256").update(value).digest("hex");

test("Миграция 12→13 сохраняет описание, выполнение и журнал; старые задачи получают пустой чеклист", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 12))
      native.exec(migration.sql);
    native.exec("PRAGMA user_version = 12");
    const tasks = new TaskRepository(adapter);
    await tasks.create(input);
    const [before] = await tasks.list();
    await tasks.setCompleted(before.id, true);
    const completed = (await tasks.list())[0];
    const coins = new CoinRepository(adapter);
    const history = await coins.history();
    await applyMigrations(adapter);
    await applyMigrations(adapter);
    assert.deepEqual((await tasks.list())[0], completed);
    assert.deepEqual((await tasks.list())[0].checklist, []);
    assert.deepEqual(await coins.history(), history);
  } finally {
    native.close();
  }
});

test("Чеклист редактируется и восстанавливается из копии без изменения монет или выполнения", async () => {
  const source = openTestDatabase(),
    destination = openTestDatabase();
  try {
    await applyMigrations(source.adapter);
    await applyMigrations(destination.adapter);
    const tasks = new TaskRepository(source.adapter);
    const coins = new CoinRepository(source.adapter);
    await tasks.create({ ...input, checklist });
    let [task] = await tasks.list();
    assert.equal(task.description, "Подготовка к отпуску");
    assert.equal(task.checklist?.[0].title, "Купить билеты");
    await tasks.setCompleted(task.id, true);
    const history = await coins.history();
    await tasks.update(task.id, {
      ...task,
      checklist: [{ ...checklist[1], title: "Отель выбран", completed: true }],
    });
    [task] = await tasks.list();
    assert.ok(task.completedAt);
    assert.deepEqual(await coins.history(), history);
    // Старый вызывающий код без checklist сохраняет существующие пункты.
    await tasks.update(task.id, input);
    assert.deepEqual((await tasks.list())[0].checklist, task.checklist);
    const backup = new BackupRepository(source.adapter);
    const decoded = await decodeBackup(
      await encodeBackup(await backup.exportData(), hash),
      hash,
    );
    await new BackupRepository(destination.adapter).restore(decoded.data);
    assert.deepEqual(
      await new TaskRepository(destination.adapter).list(),
      await tasks.list(),
    );
    await tasks.delete(task.id);
    await tasks.restore(task.id);
    assert.deepEqual((await tasks.list())[0].checklist, task.checklist);
    await tasks.update(task.id, { ...input, checklist: [] });
    assert.deepEqual((await tasks.list())[0].checklist, []);
  } finally {
    source.native.close();
    destination.native.close();
  }
});

test("Неверные пункты и повреждённые копии не перезаписывают задачу", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter);
    await tasks.create({ ...input, checklist });
    const [original] = await tasks.list();
    for (const invalid of [
      [{ id: "", title: "Пункт", completed: false }],
      [{ id: "one", title: " ", completed: false }],
      [checklist[0], checklist[0]],
      [{ id: "one", title: "Пункт", completed: 1 }],
    ]) {
      await assert.rejects(
        tasks.update(original.id, {
          ...input,
          checklist: invalid as typeof checklist,
        }),
        /чеклист/,
      );
      assert.deepEqual((await tasks.list())[0], original);
    }
    const backup = new BackupRepository(adapter);
    const originalData = await backup.exportData();
    for (const value of [
      "broken",
      "{}",
      '[{"id":"one","title":"","completed":false}]',
      null,
    ]) {
      const damaged = structuredClone(originalData);
      damaged.tasks[0].checklist = value;
      await assert.rejects(backup.restore(damaged));
      assert.deepEqual(await backup.exportData(), originalData);
    }
  } finally {
    native.close();
  }
});

test("Копия схемы 12 импортируется с описанием и пустым чеклистом", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter);
    await tasks.create(input);
    const data = await new BackupRepository(adapter).exportData();
    delete data.tasks[0].checklist;
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 12,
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
    await new BackupRepository(adapter).restore(decoded.data);
    assert.equal((await tasks.list())[0].description, "Подготовка к отпуску");
    assert.deepEqual((await tasks.list())[0].checklist, []);
  } finally {
    native.close();
  }
});
