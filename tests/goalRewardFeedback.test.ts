import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { GoalRepository } from "../src/goals/repository";
import { CoinRepository } from "../src/coins/repository";
import { openTestDatabase } from "./sqlite";

const input = {
  title: "Пять тренировок",
  type: "reward" as const,
  condition: "",
  reward: "Отдых",
  target: 5,
  progress: 0,
  price: 0,
};

test("Сигнал награды нужен только при новом выполнении цели; повторы, промежуточный прогресс и отмена без сигнала", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const goals = new GoalRepository(db.adapter);
    await goals.create(input);
    assert.equal(await goals.setProgress(1, 3), false);
    assert.equal(await goals.setProgress(1, 5), true);
    assert.equal(await goals.setProgress(1, 5), false);
    assert.equal(await goals.setProgress(1, 0), false);
    assert.equal(await goals.setProgress(1, 5), true);
    assert.equal(await new CoinRepository(db.adapter).balance(), 0);
  } finally {
    db.native.close();
  }
});

test("Сигнал о выполнении возвращается только после фиксации: ошибка транзакции не оставляет выполнение или уведомление", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const goals = new GoalRepository(db.adapter);
    await goals.create({ ...input, target: 1 });
    db.native.exec(
      "CREATE TRIGGER reject_goal_notice BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT, 'notification failure'); END;",
    );
    await assert.rejects(goals.setProgress(1, 1));
    assert.equal((await goals.list())[0].progress, 0);
    assert.equal(
      db.native.prepare("SELECT COUNT(*) AS count FROM notifications").get()
        ?.count,
      0,
    );
    db.native.exec("DROP TRIGGER reject_goal_notice");
    assert.equal(await goals.setProgress(1, 1), true);
    assert.equal(await goals.setProgress(1, 1), false);
    await assert.rejects(goals.setProgress(1, 2));
    assert.equal((await goals.list())[0].progress, 1);
  } finally {
    db.native.close();
  }
});
