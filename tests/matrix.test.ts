import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  applyMigrations,
  migrations,
  SCHEMA_VERSION,
} from "../src/database/migrations";
import { BackupRepository } from "../src/backup/repository";
import {
  decodeBackup,
  encodeBackup,
  validateBackupData,
} from "../src/backup/model";
import { CoinRepository } from "../src/coins/repository";
import { SettingsRepository } from "../src/settings/repository";
import { TaskRepository } from "../src/tasks/repository";
import { createTaskDraft, validateTask } from "../src/tasks/model";
import {
  matrixDropTarget,
  tasksInMatrixGroup,
  validateMatrixGroup,
  type MatrixDropTarget,
} from "../src/matrix/model";
import { openTestDatabase } from "./sqlite";

const input = {
  title: "Важное дело",
  description: "Детали",
  scheduledDate: "2026-12-16",
  difficulty: "high" as const,
  rewardOverride: 23,
};
const hash = async (value: string) =>
  createHash("sha256").update(value).digest("hex");
async function setup() {
  const db = openTestDatabase();
  await applyMigrations(db.adapter);
  return {
    ...db,
    tasks: new TaskRepository(db.adapter),
    coins: new CoinRepository(db.adapter),
    backup: new BackupRepository(db.adapter),
    settings: new SettingsRepository(db.adapter),
  };
}

test("матрица: распределение и редактирование независимы от даты, сложности, порядка и награды", async () => {
  const db = await setup();
  try {
    await db.tasks.create(input);
    await db.tasks.create({
      ...input,
      title: "Без даты",
      scheduledDate: null,
      matrixQuadrant: "plan",
    });
    const [original, planned] = await db.tasks.list();
    assert.equal(original.matrixQuadrant, null);
    await db.tasks.moveToMatrix(original.id, "do");
    const moved = (await db.tasks.list())[0];
    assert.deepEqual(
      { ...moved, matrixQuadrant: null, updatedAt: original.updatedAt },
      original,
    );
    assert.equal(await db.coins.balance(), 0);
    const timestamp = moved.updatedAt;
    await db.tasks.moveToMatrix(original.id, "do");
    assert.equal((await db.tasks.list())[0].updatedAt, timestamp);
    await db.tasks.update(original.id, {
      ...input,
      title: "Изменено в другом разделе",
    });
    assert.equal((await db.tasks.list())[0].matrixQuadrant, "do");
    await db.tasks.update(original.id, { ...input, matrixQuadrant: "review" });
    assert.equal(
      tasksInMatrixGroup(await db.tasks.list(), "review")[0].id,
      original.id,
    );
    await db.tasks.moveToMatrix(original.id, null);
    assert.equal(tasksInMatrixGroup(await db.tasks.list(), null).length, 1);
    assert.equal(
      tasksInMatrixGroup(await db.tasks.list(), "plan")[0].id,
      planned.id,
    );
    assert.equal(createTaskDraft(undefined, null).scheduledDate, null);
    for (const invalid of ["", "urgent", 1, false, undefined]) {
      assert.throws(() => validateMatrixGroup(invalid));
      await assert.rejects(
        db.tasks.moveToMatrix(original.id, invalid as never),
      );
    }
    assert.throws(() =>
      validateTask({ ...input, matrixQuadrant: "invalid" as never }),
    );
  } finally {
    db.native.close();
  }
});

test("матрица: выполнение и отмена дают прежние монеты, перемещения не создают операций", async () => {
  const db = await setup();
  try {
    await db.tasks.create({ ...input, matrixQuadrant: "plan" });
    const [{ id }] = await db.tasks.list();
    await db.tasks.setCompleted(id, true);
    await db.tasks.setCompleted(id, true);
    assert.equal(await db.coins.balance(), 23);
    const before = (await db.backup.exportData()).coin_operations;
    await db.tasks.moveToMatrix(id, "do");
    assert.deepEqual((await db.backup.exportData()).coin_operations, before);
    await db.tasks.setCompleted(id, false);
    await db.tasks.setCompleted(id, false);
    assert.equal(await db.coins.balance(), 0);
    await db.tasks.setCompleted(id, true);
    assert.equal(await db.coins.balance(), 23);
    await db.tasks.delete(id);
    await assert.rejects(db.tasks.moveToMatrix(id, "review"), /не найдена/);
    await db.tasks.restore(id);
    assert.equal((await db.tasks.list())[0].matrixQuadrant, "do");
    assert.equal(await db.coins.balance(), 23);
  } finally {
    db.native.close();
  }
});

test("матрица: ошибка записи откатывает перенос, остальные поля и журнал сохраняются", async () => {
  const db = await setup();
  try {
    await db.tasks.create({ ...input, matrixQuadrant: "plan" });
    const before = await db.backup.exportData();
    db.native.exec(
      "CREATE TRIGGER fail_matrix BEFORE UPDATE OF matrix_quadrant ON tasks BEGIN SELECT RAISE(ABORT, 'Сбой переноса'); END;",
    );
    await assert.rejects(
      db.tasks.moveToMatrix(Number(before.tasks[0].id), "do"),
      /Сбой переноса/,
    );
    assert.deepEqual(await db.backup.exportData(), before);
  } finally {
    db.native.close();
  }
});

test("матрица: копия сохраняет распределение, скрытие обеих панелей и отвергает неверный квадрант", async () => {
  const db = await setup();
  try {
    await db.tasks.create({ ...input, matrixQuadrant: "delegate" });
    const [{ id }] = await db.tasks.list();
    await db.settings.saveBottomTabs(["Matrix", "Tasks"]);
    await db.settings.saveSideMenu([]);
    const data = await db.backup.exportData();
    const payload = await decodeBackup(await encodeBackup(data, hash), hash);
    await db.tasks.moveToMatrix(id, "review");
    await db.backup.restore(payload.data);
    assert.equal((await db.tasks.list())[0].matrixQuadrant, "delegate");
    assert.deepEqual(await db.settings.bottomTabs(), ["Matrix", "Tasks"]);
    assert.deepEqual(await db.settings.sideMenu(), []);
    const invalid = structuredClone(data);
    invalid.tasks[0].matrix_quadrant = "urgent";
    assert.throws(() => validateBackupData(invalid));
    await assert.rejects(db.backup.restore(invalid));
    assert.deepEqual(await db.backup.exportData(), data);
  } finally {
    db.native.close();
  }
});

test("матрица: миграция 16→17 и старая копия сохраняют дела, монеты и нижние вкладки", async () => {
  const db = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 16))
      db.native.exec(migration.sql);
    db.native.exec("PRAGMA user_version = 16");
    const tasks = new TaskRepository(db.adapter),
      backup = new BackupRepository(db.adapter),
      settings = new SettingsRepository(db.adapter);
    await tasks.create(input);
    const [{ id }] = await tasks.list();
    await tasks.setCompleted(id, true);
    await settings.saveBottomTabs(["Tasks", "Calendar"]);
    await settings.saveSideMenu(["Goals", "Calendar"]);
    const legacy = await backup.exportData();
    const oldData = structuredClone(legacy);
    for (const row of oldData.tasks) delete row.matrix_quadrant;
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 16,
      createdAt: new Date().toISOString(),
      data: oldData,
    };
    const encoded = JSON.stringify({
      payload,
      checksum: await hash(JSON.stringify(payload)),
    });
    await applyMigrations(db.adapter);
    assert.equal(
      db.native.prepare("PRAGMA user_version").get()?.user_version,
      SCHEMA_VERSION,
    );
    assert.deepEqual(await settings.sideMenu(), [
      "Goals",
      "Calendar",
      "Matrix",
    ]);
    assert.deepEqual(await settings.bottomTabs(), ["Tasks", "Calendar"]);
    assert.equal((await tasks.list())[0].matrixQuadrant, null);
    assert.equal(await new CoinRepository(db.adapter).balance(), 23);
    const upgraded = await decodeBackup(encoded, hash);
    await backup.restore(upgraded.data);
    assert.equal(
      (await tasks.list())[0].completedAt,
      legacy.tasks[0].completed_at,
    );
    assert.equal((await tasks.list())[0].matrixQuadrant, null);
    assert.deepEqual(await settings.sideMenu(), [
      "Goals",
      "Calendar",
      "Matrix",
    ]);
    await settings.saveSideMenu([]);
    await applyMigrations(db.adapter);
    assert.deepEqual(await settings.sideMenu(), []);
    assert.deepEqual(
      (await backup.exportData()).coin_operations,
      legacy.coin_operations,
    );
  } finally {
    db.native.close();
  }
});

test("матрица: DnD выбирает только видимый квадрант, границы и отмена вне сетки", () => {
  const bounds: MatrixDropTarget[] = [
    { quadrant: "do", x: 16, y: 80, width: 140, height: 110 },
    { quadrant: "plan", x: 164, y: 80, width: 140, height: 110 },
    { quadrant: "delegate", x: 16, y: 198, width: 140, height: 110 },
    { quadrant: "review", x: 164, y: 198, width: 140, height: 110 },
  ];
  assert.equal(matrixDropTarget(bounds, 16, 80), "do");
  assert.equal(matrixDropTarget(bounds, 200, 150), "plan");
  assert.equal(matrixDropTarget(bounds, 80, 250), "delegate");
  assert.equal(matrixDropTarget(bounds, 200, 250), "review");
  for (const [x, y] of [
    [160, 100],
    [100, 194],
    [304, 150],
    [200, 500],
    [0, 0],
  ])
    assert.equal(matrixDropTarget(bounds, x, y), null);
  assert.equal(matrixDropTarget([], 100, 100), null);
  assert.equal(matrixDropTarget([{ ...bounds[0], height: 0 }], 100, 80), null);
});
