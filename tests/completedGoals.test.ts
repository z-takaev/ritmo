import assert from "node:assert/strict";
import { test } from "node:test";
import { isCompletedGoal } from "../src/goals/model";
import { applyMigrations } from "../src/database/migrations";
import { GoalRepository } from "../src/goals/repository";
import { CoinRepository } from "../src/coins/repository";
import { openTestDatabase } from "./sqlite";
test("Разовые награды и цели переходят в завершённые и возвращаются после отмены, многоразовые остаются активными", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const goals = new GoalRepository(db.adapter);
    await new CoinRepository(db.adapter).setBalance(1000, "initial", 0);
    const wish = {
      title: "Отдых",
      type: "wish" as const,
      condition: "",
      reward: "",
      target: 1,
      progress: 0,
      price: 10,
    };
    await goals.create(wish);
    await goals.create({ ...wish, repeatable: true });
    await goals.create({
      ...wish,
      type: "reward",
      reward: "Прогулка",
      price: 0,
    });
    await goals.purchase(1, 10, "first");
    await goals.purchase(2, 10, "second");
    await goals.setProgress(3, 1);
    let rows = await goals.list();
    assert.deepEqual(
      rows.filter(isCompletedGoal).map((goal) => goal.id),
      [1, 3],
    );
    assert.equal(isCompletedGoal(rows.find((goal) => goal.id === 2)!), false);
    await goals.cancelPurchase(
      1,
      rows.find((goal) => goal.id === 1)!.purchaseOperationId!,
    );
    await goals.setProgress(3, 0);
    rows = await goals.list();
    assert.equal(rows.filter(isCompletedGoal).length, 0);
    assert.equal(rows.find((goal) => goal.id === 2)!.purchaseCount, 1);
  } finally {
    db.native.close();
  }
});
