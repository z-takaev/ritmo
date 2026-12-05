import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { applyMigrations, migrations } from "../src/database/migrations";
import { GoalRepository } from "../src/goals/repository";
import { CoinRepository } from "../src/coins/repository";
import { BackupRepository } from "../src/backup/repository";
import { decodeBackup, encodeBackup } from "../src/backup/model";
import { addDays, localDate } from "../src/tasks/dates";
import { createTaskDraft } from "../src/tasks/model";
import { openTestDatabase } from "./sqlite";

const reward = {
  type: "reward" as const,
  title: "Книга",
  condition: "",
  reward: "Кафе",
  target: 3,
  progress: 0,
  price: 0,
};
const hash = async (value: string) =>
  createHash("sha256").update(value).digest("hex");

test("Миграция 11 сохраняет цели, покупки и порядок; сортировка атомарна и оставляет скрытые позиции", async () => {
  const db = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 10))
      db.native.exec(migration.sql);
    db.native.exec("PRAGMA user_version = 10");
    const goals = new GoalRepository(db.adapter);
    for (const title of ["А", "Б", "В"])
      await goals.create({ ...reward, title });
    const original = await goals.list();
    await applyMigrations(db.adapter);
    await applyMigrations(db.adapter);
    assert.deepEqual(
      (await goals.list()).map((goal) => goal.title),
      ["А", "Б", "В"],
    );
    const [a, b, c] = original.map((goal) => goal.id);
    await goals.reorder([c, a]);
    assert.deepEqual(
      (await goals.list()).map((goal) => goal.id),
      [c, b, a],
    );
    await assert.rejects(goals.reorder([a, a]), /Некорректный/);
    await assert.rejects(goals.reorder([a, 99999]), /изменился/);
    db.native.exec(
      `CREATE TRIGGER fail_order BEFORE UPDATE OF sort_order ON goals WHEN NEW.id = ${a} BEGIN SELECT RAISE(ABORT, 'Сбой'); END`,
    );
    await assert.rejects(goals.reorder([a, b, c]), /Сбой/);
    assert.deepEqual(
      (await goals.list()).map((goal) => goal.id),
      [c, b, a],
    );
    db.native.exec("DROP TRIGGER fail_order");
    await goals.update(c, { ...reward, title: "Обновлено", progress: 1 });
    await goals.create({ ...reward, title: "Г" });
    assert.deepEqual(
      (await goals.list()).map((goal) => goal.title),
      ["Обновлено", "Б", "А", "Г"],
    );
  } finally {
    db.native.close();
  }
});

test("Срок действует включительно; истёкшие цели удаляются без изменения покупок и монет", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const goals = new GoalRepository(db.adapter);
    const coins = new CoinRepository(db.adapter);
    const today = localDate();
    await coins.setBalance(100, "fund", 0);
    await goals.create({ ...reward, deadline: today });
    await goals.create({
      ...reward,
      type: "wish",
      price: 20,
      repeatable: true,
      deadline: today,
    });
    const [progress, wish] = await goals.list();
    await goals.purchase(wish.id, 20, "first");
    const history = await coins.history();
    assert.equal((await goals.list()).length, 2);
    db.native.prepare("UPDATE goals SET deadline = ?").run(addDays(today, -1));
    await assert.rejects(goals.purchase(wish.id, 20, "late"), /недоступна/);
    await assert.rejects(goals.setProgress(progress.id, 1), /недоступна/);
    assert.deepEqual(await goals.list(), []);
    assert.deepEqual(await goals.list(), []);
    assert.equal(await coins.balance(), 80);
    assert.deepEqual(await coins.history(), history);
    assert.equal(
      db.native
        .prepare("SELECT COUNT(*) AS n FROM goals WHERE deleted_at IS NOT NULL")
        .get()?.n,
      2,
    );
    assert.equal(
      db.native.prepare("SELECT COUNT(*) AS n FROM goal_purchases").get()?.n,
      1,
    );
    await assert.rejects(
      goals.create({ ...reward, deadline: "2026-02-30" }),
      /дата/,
    );
  } finally {
    db.native.close();
  }
});

test("Копия сохраняет сроки и порядок, копия схемы 10 обновляется без потери целей", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const goals = new GoalRepository(db.adapter);
    const backup = new BackupRepository(db.adapter);
    await goals.create({ ...reward, deadline: addDays(localDate(), 5) });
    await goals.create({ ...reward, title: "Вторая" });
    const list = await goals.list();
    await goals.reorder(list.map((goal) => goal.id).reverse());
    const expected = await goals.list();
    const encoded = await encodeBackup(await backup.exportData(), hash);
    await backup.restore((await decodeBackup(encoded, hash)).data);
    assert.deepEqual(await goals.list(), expected);
    const data = await backup.exportData();
    for (const goal of data.goals) {
      delete goal.deadline;
      delete goal.sort_order;
    }
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 10,
      createdAt: new Date().toISOString(),
      data,
    };
    await backup.restore(
      (
        await decodeBackup(
          JSON.stringify({
            payload,
            checksum: await hash(JSON.stringify(payload)),
          }),
          hash,
        )
      ).data,
    );
    assert.deepEqual(
      (await goals.list()).map((goal) => goal.deadline),
      [null, null],
    );
    assert.equal((await goals.list()).length, 2);
  } finally {
    db.native.close();
  }
});

test("Новая задача получает выбранную дату календаря", () => {
  assert.equal(
    createTaskDraft(undefined, "2027-01-03").scheduledDate,
    "2027-01-03",
  );
});
