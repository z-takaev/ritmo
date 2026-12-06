import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { applyMigrations, migrations } from "../src/database/migrations";
import { GoalRepository } from "../src/goals/repository";
import { type GoalInput, isAchieved } from "../src/goals/model";
import { CoinRepository } from "../src/coins/repository";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

const input: GoalInput = {
  type: "reward",
  title: "Прочитать книги",
  condition: "Книги",
  target: 5,
  progress: 0,
  reward: "Новая книга",
  price: 0,
};
const wish: GoalInput = { ...input, type: "wish", title: "Телефон", price: 80 };
async function setup() {
  const database = openTestDatabase();
  await applyMigrations(database.adapter);
  return {
    ...database,
    goals: new GoalRepository(database.adapter),
    coins: new CoinRepository(database.adapter),
    tasks: new TaskRepository(database.adapter),
  };
}
async function fund(tasks: TaskRepository) {
  await tasks.create({
    title: "Заработать",
    description: "",
    scheduledDate: null,
    rewardOverride: 100,
  });
  const id = (await tasks.list())[0].id;
  await tasks.setCompleted(id, true);
  return id;
}

test("Два типа целей, ручной прогресс и разблокировка без начисления монет", async () => {
  const { native, goals, coins } = await setup();
  try {
    await goals.create(input);
    await goals.create({ ...input, type: "reward", reward: "Кафе" });
    await goals.create(wish);
    const list = await goals.list();
    assert.deepEqual(
      list.map((goal) => goal.type),
      ["reward", "reward", "wish"],
    );
    assert.equal(isAchieved(list[1]), false);
    await goals.setProgress(list[1].id, 5);
    await goals.setProgress(list[1].id, 5);
    assert.equal(isAchieved((await goals.list())[1]), true);
    await goals.setProgress(list[1].id, 4);
    assert.equal(isAchieved((await goals.list())[1]), false);
    assert.equal(await coins.balance(), 0);
    assert.deepEqual(await coins.history(), []);
    await assert.rejects(goals.setProgress(list[0].id, 6), /Прогресс/);
    await assert.rejects(goals.setProgress(list[2].id, 1), /за монеты/);
    for (const invalid of [
      { title: " " },
      { target: 0 },
      { progress: -1 },
      { progress: 1.5 },
      { target: Infinity },
      { type: "reward", reward: "" },
      { type: "wish", price: 0 },
      { type: "wish", price: -1 },
    ]) {
      await assert.rejects(goals.create({ ...input, ...invalid } as GoalInput));
    }
  } finally {
    native.close();
  }
});

test("Покупка атомарна и идемпотентна; история сохраняется после удаления и отмены заработка", async () => {
  const { native, goals, coins, tasks } = await setup();
  try {
    await goals.create(wish);
    const id = (await goals.list())[0].id;
    await assert.rejects(goals.purchase(id, 80), /Недостаточно/);
    assert.equal((await goals.list())[0].purchasedAt, null);
    const taskId = await fund(tasks);
    await assert.rejects(goals.purchase(id, 79), /Цена изменилась/);
    assert.deepEqual(
      await Promise.all([goals.purchase(id, 80), goals.purchase(id, 80)]),
      [true, false],
    );
    assert.equal(await coins.balance(), 20);
    assert.ok((await goals.list())[0].purchasedAt);
    const history = await coins.history();
    assert.equal(history[0].label, "Телефон");
    assert.equal(history[0].amount, -80);
    await goals.update(id, { ...wish, title: "Другое" });
    assert.equal((await goals.list())[0].title, "Другое");
    assert.deepEqual(await coins.history(), history);
    await goals.remove(id);
    await goals.remove(id);
    assert.deepEqual(await goals.list(), []);
    assert.deepEqual(await coins.history(), history);
    await tasks.setCompleted(taskId, false);
    assert.equal(await coins.balance(), -80);
    await goals.create({ ...wish, price: 1 });
    await assert.rejects(
      goals.purchase((await goals.list())[0].id, 1),
      /Недостаточно/,
    );
  } finally {
    native.close();
  }
});

test("Два желания не могут потратить один баланс; сбой после списания откатывает всю покупку", async () => {
  const { native, goals, coins, tasks } = await setup();
  try {
    await fund(tasks);
    await goals.create(wish);
    await goals.create(wish);
    const [first, second] = await goals.list();
    native.exec(
      "CREATE TRIGGER fail_purchase BEFORE INSERT ON goal_purchases BEGIN SELECT RAISE(ABORT, 'Сбой покупки'); END;",
    );
    await assert.rejects(goals.purchase(first.id, 80), /Сбой покупки/);
    assert.equal(await coins.balance(), 100);
    assert.equal((await goals.list())[0].purchasedAt, null);
    assert.equal((await coins.history()).length, 1);
    native.exec("DROP TRIGGER fail_purchase");
    const results = await Promise.allSettled([
      goals.purchase(first.id, 80),
      goals.purchase(second.id, 80),
    ]);
    assert.equal(
      results.filter((result) => result.status === "fulfilled").length,
      1,
    );
    assert.equal(await coins.balance(), 20);
    assert.equal(
      (await goals.list()).filter((goal) => goal.purchasedAt).length,
      1,
    );
  } finally {
    native.close();
  }
});

test("Миграция 7 сохраняет прежние данные; цели и покупка восстанавливаются из файла", async () => {
  const directory = mkdtempSync(path.join(process.cwd(), ".goals-test-"));
  const filename = path.join(directory, "goals.db");
  let db = openTestDatabase(filename);
  try {
    for (const migration of migrations.filter((item) => item.version <= 6))
      db.native.exec(migration.sql);
    db.native.exec("PRAGMA user_version = 6");
    await fund(new TaskRepository(db.adapter));
    await applyMigrations(db.adapter);
    let goals = new GoalRepository(db.adapter);
    await goals.create({
      ...input,
      type: "reward",
      reward: "Кафе",
      progress: 3,
    });
    await goals.create(wish);
    const id = (await goals.list())[1].id;
    await goals.purchase(id, 80);
    const saved = await goals.list();
    const history = await new CoinRepository(db.adapter).history();
    db.native.close();
    db = openTestDatabase(filename);
    await applyMigrations(db.adapter);
    goals = new GoalRepository(db.adapter);
    assert.deepEqual(await goals.list(), saved);
    assert.equal(await goals.purchase(id, 80), false);
    assert.equal(await new CoinRepository(db.adapter).balance(), 20);
    assert.deepEqual(await new CoinRepository(db.adapter).history(), history);
    assert.equal((await new TaskRepository(db.adapter).list()).length, 1);
  } finally {
    db.native.close();
    rmSync(directory, { recursive: true });
  }
});

test("Редактирование сохраняет прогресс, изменение цены не меняет прошлые операции", async () => {
  const { native, goals, coins, tasks } = await setup();
  try {
    await fund(tasks);
    await goals.create(input);
    await goals.create(wish);
    const [goal, purchase] = await goals.list();
    await goals.update(goal.id, { ...input, title: "Новая цель", progress: 2 });
    assert.equal((await goals.list())[0].progress, 2);
    await assert.rejects(goals.update(goal.id, { ...wish }), /Тип/);
    await goals.update(purchase.id, {
      ...wish,
      title: "Новое желание",
      price: 50,
    });
    await assert.rejects(goals.purchase(purchase.id, 80), /Цена изменилась/);
    await goals.purchase(purchase.id, 50);
    assert.equal((await coins.history())[0].label, "Новое желание");
    assert.equal(await coins.balance(), 50);
    await assert.rejects(goals.purchase(goal.id, 0), /не продаётся/);
  } finally {
    native.close();
  }
});

test("Обычные цели удаляются миграцией без потери данных остальных целей и покупок", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 7))
      native.exec(migration.sql);
    native.exec(`PRAGMA user_version = 7;
      INSERT INTO goals (type, title, reward, target, progress, price, created_at, updated_at)
      VALUES ('goal', 'Старая обычная', '', 10, 3, 0, '2026-11-29', '2026-11-29');`);
    const goals = new GoalRepository(adapter);
    await goals.create(input);
    await goals.create(wish);
    await fund(new TaskRepository(adapter));
    const purchaseId = (await goals.list()).find(
      (goal) => goal.type === "wish",
    )!.id;
    await goals.purchase(purchaseId, 80);
    const history = await new CoinRepository(adapter).history();
    await applyMigrations(adapter);
    await applyMigrations(adapter);
    assert.deepEqual(
      (await goals.list()).map((goal) => goal.type),
      ["reward", "wish"],
    );
    const legacy = native
      .prepare("SELECT progress, deleted_at FROM goals WHERE type = 'goal'")
      .get();
    assert.equal(legacy?.progress, 3);
    assert.ok(legacy?.deleted_at);
    assert.deepEqual(await new CoinRepository(adapter).history(), history);
    assert.equal(await new CoinRepository(adapter).balance(), 20);
    await assert.rejects(
      goals.create({ ...input, type: "goal" }),
      /больше не поддерживаются/,
    );
  } finally {
    native.close();
  }
});
