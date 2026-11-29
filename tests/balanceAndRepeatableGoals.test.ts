import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { applyMigrations, migrations } from "../src/database/migrations";
import { CoinRepository } from "../src/coins/repository";
import { GoalRepository } from "../src/goals/repository";
import { TaskRepository } from "../src/tasks/repository";
import { BackupRepository } from "../src/backup/repository";
import { decodeBackup, encodeBackup } from "../src/backup/model";
import { calculateStatistics } from "../src/statistics/model";
import { openTestDatabase } from "./sqlite";
const wish = {
  type: "wish" as const,
  title: "Кафе",
  condition: "",
  reward: "",
  target: 1,
  progress: 0,
  price: 30,
  repeatable: true,
};
const hash = async (text: string) =>
  createHash("sha256").update(text).digest("hex");
async function setup() {
  const db = openTestDatabase();
  await applyMigrations(db.adapter);
  return {
    ...db,
    coins: new CoinRepository(db.adapter),
    goals: new GoalRepository(db.adapter),
    backup: new BackupRepository(db.adapter),
  };
}
test("Ручной баланс: увеличение, уменьшение, ноль, повторы и устаревший баланс", async () => {
  const db = await setup();
  try {
    await Promise.all([
      db.coins.setBalance(100, "initial", 0),
      db.coins.setBalance(100, "initial", 0),
    ]);
    assert.equal(await db.coins.balance(), 100);
    assert.equal((await db.coins.history()).length, 1);
    await db.coins.setBalance(25, "reduce", 100);
    assert.equal((await db.coins.history())[0].amount, -75);
    await assert.rejects(
      db.coins.setBalance(40, "stale", 100),
      /Баланс изменился/,
    );
    for (const value of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
      await assert.rejects(db.coins.setBalance(value, "invalid", 25));
    await db.coins.setBalance(0, "zero", 25);
    await db.coins.setBalance(0, "same", 0);
    assert.equal(await db.coins.balance(), 0);
    assert.equal((await db.coins.history()).length, 3);
    db.native.exec(
      "CREATE TRIGGER fail_adjustment BEFORE INSERT ON coin_operations BEGIN SELECT RAISE(ABORT, 'Сбой'); END;",
    );
    await assert.rejects(db.coins.setBalance(10, "failed", 0), /Сбой/);
    assert.equal(await db.coins.balance(), 0);
  } finally {
    db.native.close();
  }
});
test("Многоразовая награда: разные покупки, одинаковый запрос, недостаток монет и откат", async () => {
  const db = await setup();
  try {
    await db.coins.setBalance(100, "initial", 0);
    await db.goals.create(wish);
    const id = (await db.goals.list())[0].id;
    assert.deepEqual(
      await Promise.all([
        db.goals.purchase(id, 30, "one"),
        db.goals.purchase(id, 30, "one"),
      ]),
      [true, false],
    );
    await db.goals.purchase(id, 30, "two");
    assert.equal((await db.goals.list())[0].purchaseCount, 2);
    assert.equal(await db.coins.balance(), 40);
    db.native.exec(
      "CREATE TRIGGER fail_purchase BEFORE INSERT ON goal_purchases BEGIN SELECT RAISE(ABORT, 'Сбой'); END;",
    );
    await assert.rejects(db.goals.purchase(id, 30, "failed"), /Сбой/);
    assert.equal(await db.coins.balance(), 40);
    db.native.exec("DROP TRIGGER fail_purchase");
    await db.goals.purchase(id, 30, "three");
    await assert.rejects(db.goals.purchase(id, 30, "four"), /Недостаточно/);
    assert.equal((await db.goals.list())[0].purchaseCount, 3);
    await assert.rejects(db.goals.purchase(id, 30), /идентификатор/);
  } finally {
    db.native.close();
  }
});
test("Повторные покупки и корректировки сохраняются в копии после изменения цены и названия", async () => {
  const source = await setup(),
    destination = await setup();
  try {
    await source.coins.setBalance(100, "initial", 0);
    await source.goals.create(wish);
    const id = (await source.goals.list())[0].id;
    await source.goals.purchase(id, 30, "one");
    await source.goals.update(id, { ...wish, title: "Кино", price: 20 });
    await source.goals.purchase(id, 20, "two");
    await source.coins.setBalance(15, "reduce", 50);
    const data = (
      await decodeBackup(
        await encodeBackup(await source.backup.exportData(), hash),
        hash,
      )
    ).data;
    await destination.backup.restore(data);
    assert.deepEqual(
      await destination.coins.history(),
      await source.coins.history(),
    );
    assert.deepEqual(await destination.goals.list(), await source.goals.list());
    assert.equal(await destination.coins.balance(), 15);
    await destination.goals.remove(id);
    await destination.backup.exportData();
  } finally {
    source.native.close();
    destination.native.close();
  }
});
test("Миграция 9 → 10 сохраняет покупки, компенсации, баланс и последовательность журнала", async () => {
  const db = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 9))
      db.native.exec(migration.sql);
    db.native.exec("PRAGMA user_version = 9");
    const tasks = new TaskRepository(db.adapter),
      goals = new GoalRepository(db.adapter),
      coins = new CoinRepository(db.adapter);
    await tasks.create({
      title: "Заработок",
      description: "",
      scheduledDate: null,
      rewardOverride: 100,
    });
    const taskId = (await tasks.list())[0].id;
    await tasks.setCompleted(taskId, true);
    await goals.create({ ...wish, repeatable: false });
    await goals.purchase((await goals.list())[0].id, 30);
    await tasks.setCompleted(taskId, false);
    const before = await coins.history();
    await applyMigrations(db.adapter);
    await applyMigrations(db.adapter);
    assert.deepEqual(await coins.history(), before);
    assert.equal(await coins.balance(), -30);
    assert.equal((await goals.list())[0].repeatable, false);
    assert.equal((await goals.list())[0].purchaseCount, 1);
    assert.deepEqual(db.native.prepare("PRAGMA foreign_key_check").all(), []);
    await coins.setBalance(0, "repair", -30);
    await new BackupRepository(db.adapter).exportData();
  } finally {
    db.native.close();
  }
});
test("Копия схемы 9 импортируется с разовыми целями после проверки контрольной суммы", async () => {
  const db = await setup();
  try {
    await db.goals.create({ ...wish, repeatable: false });
    const data = await db.backup.exportData();
    for (const goal of data.goals) delete goal.repeatable;
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 9,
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
    await db.backup.restore(decoded.data);
    assert.equal((await db.goals.list())[0].repeatable, false);
  } finally {
    db.native.close();
  }
});
test("Корректировки баланса исключены из заработка в статистике; цель с одной отметкой обратима", async () => {
  const db = await setup();
  try {
    const today = "2026-11-29";
    const stats = calculateStatistics(
      {
        tasks: [],
        habits: [],
        operations: [
          { kind: "earn", amount: 10, createdAt: `${today}T12:00:00Z` },
          { kind: "reversal", amount: -5, createdAt: `${today}T12:00:00Z` },
          { kind: "adjustment", amount: 200, createdAt: `${today}T12:00:00Z` },
        ],
      },
      { from: today, to: today },
      today,
    );
    assert.equal(stats.earned, 5);
    await db.goals.create({
      ...wish,
      type: "reward",
      reward: "Кафе",
      repeatable: false,
      price: 0,
    });
    const id = (await db.goals.list())[0].id;
    await db.goals.setProgress(id, 1);
    await db.goals.setProgress(id, 1);
    assert.equal((await db.goals.list())[0].progress, 1);
    await db.goals.setProgress(id, 0);
    assert.equal((await db.goals.list())[0].progress, 0);
    assert.equal(await db.coins.balance(), 0);
  } finally {
    db.native.close();
  }
});
