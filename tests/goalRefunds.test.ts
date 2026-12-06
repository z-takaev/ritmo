import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { BackupRepository } from "../src/backup/repository";
import {
  decodeBackup,
  encodeBackup,
  type BackupData,
} from "../src/backup/model";
import { CoinRepository } from "../src/coins/repository";
import { applyMigrations, migrations } from "../src/database/migrations";
import { GoalRepository } from "../src/goals/repository";
import { isAchieved, type GoalInput } from "../src/goals/model";
import { calculateStatistics } from "../src/statistics/model";
import { TaskRepository } from "../src/tasks/repository";
import { localDate } from "../src/tasks/dates";
import { openTestDatabase } from "./sqlite";

const wish: GoalInput = {
  type: "wish",
  title: "Книга",
  condition: "",
  reward: "",
  target: 1,
  progress: 0,
  price: 80,
  repeatable: false,
};
const hash = async (text: string) =>
  createHash("sha256").update(text).digest("hex");
async function setup() {
  const db = openTestDatabase();
  await applyMigrations(db.adapter);
  const goals = new GoalRepository(db.adapter);
  const coins = new CoinRepository(db.adapter);
  await coins.setBalance(100, "initial", 0);
  await goals.create(wish);
  return {
    ...db,
    goals,
    coins,
    backup: new BackupRepository(db.adapter),
    id: (await goals.list())[0].id,
  };
}

test("Отмена разовой покупки возвращает исходную цену; повтор и устаревшие запросы не меняют новый цикл", async () => {
  const db = await setup();
  try {
    assert.equal(await db.goals.purchase(db.id, 80, "first"), true);
    const first = (await db.goals.list())[0].purchaseOperationId!;
    await db.goals.update(db.id, { ...wish, title: "Другая книга", price: 30 });
    const original = (await db.coins.history()).find(
      (row) => row.id === first,
    )!;
    assert.equal(original.amount, -80);
    assert.equal(original.label, "Книга");
    await assert.rejects(
      db.goals.update(db.id, { ...wish, repeatable: true }),
      /Сначала отмените/,
    );
    assert.deepEqual(
      await Promise.all([
        db.goals.cancelPurchase(db.id, first),
        db.goals.cancelPurchase(db.id, first),
      ]),
      [true, false],
    );
    assert.equal(await db.coins.balance(), 100);
    assert.equal((await db.goals.list())[0].purchasedAt, null);
    assert.equal((await db.goals.list())[0].purchaseCount, 0);
    assert.equal(await db.goals.purchase(db.id, 30, "second"), true);
    const second = (await db.goals.list())[0].purchaseOperationId!;
    assert.notEqual(first, second);
    assert.equal(await db.goals.cancelPurchase(db.id, first), false);
    assert.equal((await db.goals.list())[0].purchaseOperationId, second);
    assert.equal(await db.coins.balance(), 70);
    assert.equal(await db.goals.cancelPurchase(db.id, second), true);
    assert.equal(await db.goals.purchase(db.id, 30, "second"), false);
    assert.equal(await db.coins.balance(), 100);
    const data = await db.backup.exportData();
    assert.equal(data.goal_purchases.length, 2);
    assert.equal(
      data.coin_operations.filter((row) => row.kind === "refund").length,
      2,
    );
    const today = localDate();
    assert.equal(
      calculateStatistics(
        { tasks: [], habits: [], operations: await db.coins.history() },
        { from: today, to: today },
        today,
      ).earned,
      0,
    );
    await db.coins.setBalance(0, "empty", 100);
    await assert.rejects(db.goals.purchase(db.id, 30, "third"), /Недостаточно/);
    assert.equal(await db.coins.balance(), 0);
  } finally {
    db.native.close();
  }
});

test("Возврат и состояние цели откатываются вместе; переполнение баланса не создаёт возврат", async () => {
  const db = await setup();
  try {
    await db.goals.purchase(db.id, 80, "first");
    const operationId = (await db.goals.list())[0].purchaseOperationId!;
    const before = await db.backup.exportData();
    db.native.exec(
      "CREATE TRIGGER fail_refund BEFORE UPDATE OF purchased_at ON goals WHEN NEW.purchased_at IS NULL BEGIN SELECT RAISE(ABORT, 'Сбой отмены'); END;",
    );
    await assert.rejects(
      db.goals.cancelPurchase(db.id, operationId),
      /Сбой отмены/,
    );
    assert.deepEqual(await db.backup.exportData(), before);
    db.native.exec("DROP TRIGGER fail_refund");
    await db.coins.setBalance(Number.MAX_SAFE_INTEGER, "max", 20);
    await assert.rejects(
      db.goals.cancelPurchase(db.id, operationId),
      /диапазон/,
    );
    assert.ok((await db.goals.list())[0].purchasedAt);
    assert.equal(
      (await db.coins.history()).filter((row) => row.kind === "refund").length,
      0,
    );
    await db.coins.setBalance(20, "restore", Number.MAX_SAFE_INTEGER);
    await db.goals.cancelPurchase(db.id, operationId);
    assert.equal(await db.coins.balance(), 100);
  } finally {
    db.native.close();
  }
});

test("Отмена покупок не затрагивает другие цели и недоступна для многоразовых наград", async () => {
  const db = await setup();
  try {
    await db.goals.purchase(db.id, 80, "first");
    const operationId = (await db.goals.list())[0].purchaseOperationId!;
    await db.goals.create({ ...wish, repeatable: true, price: 5 });
    const repeatable = (await db.goals.list())[1];
    await db.goals.purchase(repeatable.id, 5, "repeatable");
    await assert.rejects(
      db.goals.cancelPurchase(repeatable.id, operationId),
      /разовой/,
    );
    await db.goals.create(wish);
    const other = (await db.goals.list())[2];
    await assert.rejects(
      db.goals.cancelPurchase(other.id, operationId),
      /не найдена/,
    );
    await assert.rejects(db.goals.cancelPurchase(db.id, 9999), /не найдена/);
    assert.equal(await db.coins.balance(), 15);
  } finally {
    db.native.close();
  }
});

test("Копия после редактирования и отмены покупки восстанавливается; повреждённые возвраты отклоняются атомарно", async () => {
  const source = await setup(),
    destination = await setup();
  try {
    await source.goals.purchase(source.id, 80); // Прежний ключ разовой покупки.
    const operationId = (await source.goals.list())[0].purchaseOperationId!;
    await source.goals.update(source.id, {
      ...wish,
      title: "Изменено",
      price: 5,
    });
    await source.backup.exportData();
    await source.goals.cancelPurchase(source.id, operationId);
    const data = await source.backup.exportData();
    const payload = await decodeBackup(await encodeBackup(data, hash), hash);
    await destination.backup.restore(payload.data);
    assert.deepEqual(await destination.backup.exportData(), data);
    assert.equal(
      await destination.goals.cancelPurchase(source.id, operationId),
      false,
    );
    for (const change of [
      (copy: BackupData) => {
        copy.coin_operations.find((row) => row.kind === "refund")!.amount = 79;
      },
      (copy: BackupData) => {
        copy.coin_operations.find((row) => row.kind === "refund")!.reverses_id =
          1;
      },
      (copy: BackupData) => {
        copy.coin_operations.find((row) => row.kind === "refund")!.label =
          "Подмена";
      },
      (copy: BackupData) => {
        copy.coin_operations.find((row) => row.kind === "refund")!.source_id =
          999;
      },
      (copy: BackupData) => {
        copy.goal_purchases = [];
      },
    ]) {
      const damaged = structuredClone(data);
      change(damaged);
      await assert.rejects(destination.backup.restore(damaged));
      assert.deepEqual(await destination.backup.exportData(), data);
    }
    await destination.goals.purchase(source.id, 5, "after-import");
    assert.equal(await destination.coins.balance(), 95);
  } finally {
    source.native.close();
    destination.native.close();
  }
});

test("Миграция 13→14 и импорт копии 13 сохраняют покупки, журнал и возможность возврата", async () => {
  const legacy = openTestDatabase();
  const destination = await setup();
  try {
    for (const migration of migrations.filter((item) => item.version <= 13))
      legacy.native.exec(migration.sql);
    legacy.native.exec("PRAGMA user_version = 13");
    const coins = new CoinRepository(legacy.adapter),
      goals = new GoalRepository(legacy.adapter);
    await coins.setBalance(100, "initial", 0);
    const tasks = new TaskRepository(legacy.adapter);
    await tasks.create({
      title: "Старая отметка",
      description: "",
      scheduledDate: null,
      rewardOverride: 10,
    });
    const taskId = (await tasks.list())[0].id;
    await tasks.setCompleted(taskId, true);
    await tasks.setCompleted(taskId, false);

    await goals.create(wish);
    const id = (await goals.list())[0].id;
    await goals.purchase(id, 80);
    const data = await new BackupRepository(legacy.adapter).exportData();
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 13,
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
    await destination.backup.restore(decoded.data);
    await applyMigrations(legacy.adapter);
    await applyMigrations(legacy.adapter);
    assert.deepEqual(
      await new BackupRepository(legacy.adapter).exportData(),
      data,
    );
    assert.deepEqual(
      legacy.native.prepare("PRAGMA foreign_key_check").all(),
      [],
    );
    for (const repository of [goals, destination.goals]) {
      const goal = (await repository.list())[0];
      assert.equal(
        await repository.cancelPurchase(goal.id, goal.purchaseOperationId!),
        true,
      );
    }
    assert.equal(await coins.balance(), 100);
    assert.equal(await destination.coins.balance(), 100);
  } finally {
    legacy.native.close();
    destination.native.close();
  }
});

test("Выполненная цель с наградой редактируется и отменяется; возврат покупки при отрицательном балансе корректен", async () => {
  const db = await setup();
  try {
    await db.goals.create({
      ...wish,
      type: "reward",
      reward: "Кафе",
      price: 0,
      target: 5,
      progress: 5,
    });
    const goal = (await db.goals.list())[1];
    await db.goals.update(goal.id, { ...goal, title: "Другое название" });
    assert.equal(isAchieved((await db.goals.list())[1]), true);
    await db.goals.setProgress(goal.id, 0);
    assert.equal(isAchieved((await db.goals.list())[1]), false);
    const tasks = new TaskRepository(db.adapter);
    await db.coins.setBalance(0, "zero", 100);
    await tasks.create({
      title: "Заработок",
      description: "",
      scheduledDate: null,
      rewardOverride: 100,
    });
    const task = (await tasks.list())[0];
    await tasks.setCompleted(task.id, true);
    await db.goals.purchase(db.id, 80, "first");
    await tasks.setCompleted(task.id, false);
    assert.equal(await db.coins.balance(), -80);
    await db.goals.cancelPurchase(
      db.id,
      (await db.goals.list())[0].purchaseOperationId!,
    );
    assert.equal(await db.coins.balance(), 0);
  } finally {
    db.native.close();
  }
});
