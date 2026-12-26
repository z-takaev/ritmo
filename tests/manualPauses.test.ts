import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { BackupRepository } from "../src/backup/repository";
import { CoinRepository } from "../src/coins/repository";
import { applyMigrations, migrations } from "../src/database/migrations";
import { nextScheduledDate } from "../src/habits/details";
import { countPlanned, habitStats, isScheduled } from "../src/habits/model";
import { HabitRepository } from "../src/habits/repository";
import { openTestDatabase } from "./sqlite";

const today = "2026-12-26";
const tomorrow = "2026-12-27";
const later = "2027-03-15";
const daily = {
  title: "Чтение",
  difficulty: "low" as const,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  startDate: today,
  rewardOverride: 5,
};

async function setup(t: TestContext, legacy = false) {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  if (legacy) {
    for (const migration of migrations) {
      if (migration.version > 20) break;
      native.exec(migration.sql);
    }
    native.exec("PRAGMA user_version=20");
  } else await applyMigrations(adapter);
  return {
    adapter,
    habits: new HabitRepository(adapter),
    backup: new BackupRepository(adapter),
    coins: new CoinRepository(adapter),
  };
}

test("Ручная пауза сохраняет отметку и награду, продолжается после восстановления до возобновления", async (t) => {
  const { habits, backup } = await setup(t);
  await habits.create(daily, today);
  await habits.setCompleted(1, today, true, today);
  assert.equal(await habits.setPaused(1, true, today), "pending");
  const data = await backup.exportData();
  assert.equal(data.habit_pauses[0].start_date, tomorrow);
  assert.equal(data.habit_pauses[0].end_date, null);
  const restored = await setup(t);
  await restored.backup.restore(data);
  const [paused] = await restored.habits.list();
  assert.equal(nextScheduledDate(paused, today), null);
  assert.equal(countPlanned(paused, today, later), 1);
  assert.equal(habitStats(paused, later).current, 1);
  assert.equal(isScheduled(paused, later), false);
  await assert.rejects(restored.habits.setCompleted(1, later, true, later));
  assert.equal(await restored.coins.balance(), 5);
  assert.equal(await restored.habits.setPaused(1, false, later), "resumed");
  await restored.habits.setCompleted(1, later, true, later);
  const [resumed] = await restored.habits.list();
  assert.equal(nextScheduledDate(resumed, today), later);
  assert.equal(habitStats(resumed, later).current, 2);
  assert.equal(await restored.coins.balance(), 10);
});

test("Можно сразу снять паузу и отменить завтрашнюю, отметки и баланс сохраняются", async (t) => {
  const { habits, coins, backup } = await setup(t);
  await habits.create(daily, today);
  assert.equal(await habits.setPaused(1, true, today), "paused");
  assert.equal(isScheduled((await habits.list())[0], today), false);
  assert.equal(await habits.setPaused(1, false, today), "resumed");
  await habits.setCompleted(1, today, true, today);
  await habits.setPaused(1, true, today);
  assert.equal(await habits.setPaused(1, false, today), "cancelled");
  assert.equal(nextScheduledDate((await habits.list())[0], today), tomorrow);
  assert.deepEqual((await backup.exportData()).habit_pauses, []);
  assert.equal(await coins.balance(), 5);
});

test("Обновление схемы 20 сохраняет срок начатой паузы и допускает последующую бессрочную паузу", async (t) => {
  const { habits, adapter } = await setup(t, true);
  await habits.create(daily, today);
  await habits.pause(1, tomorrow, today);
  await applyMigrations(adapter);
  const [habit] = await habits.list();
  assert.equal(isScheduled(habit, today), false);
  assert.equal(nextScheduledDate(habit, today), tomorrow);
  await habits.setPaused(1, true, tomorrow);
  assert.equal(nextScheduledDate((await habits.list())[0], today), null);
});

test("Восстановление отклоняет отметки и пересечения внутри бессрочной паузы", async (t) => {
  const { habits, backup, coins } = await setup(t);
  await habits.create(daily, today);
  await habits.setCompleted(1, today, true, today);
  await habits.setPaused(1, true, today);
  const data = await backup.exportData();
  data.habit_pauses.push({ habit_id: 1, start_date: later, end_date: null });
  await assert.rejects(backup.restore(data));
  data.habit_pauses.pop();
  data.habit_pauses[0].start_date = today;
  await assert.rejects(backup.restore(data));
  assert.equal(await coins.balance(), 5);
  assert.equal((await habits.list())[0].pauses?.[0].start, tomorrow);
});
