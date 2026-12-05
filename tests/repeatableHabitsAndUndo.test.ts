import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { applyMigrations, migrations } from "../src/database/migrations";
import { HabitRepository } from "../src/habits/repository";
import { completionCount, habitStats } from "../src/habits/model";
import { TaskRepository } from "../src/tasks/repository";
import { GoalRepository } from "../src/goals/repository";
import { CoinRepository } from "../src/coins/repository";
import { BackupRepository } from "../src/backup/repository";
import { decodeBackup, encodeBackup } from "../src/backup/model";
import { StatisticsRepository } from "../src/statistics/repository";
import { calculateStatistics } from "../src/statistics/model";
import { addDays, localDate } from "../src/tasks/dates";
import { openTestDatabase } from "./sqlite";

const today = localDate();
const input = {
  title: "Пить воду",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  difficulty: "medium" as const,
  rewardOverride: null,
  repeatable: true,
};
const taskInput = {
  title: "Задача",
  description: "",
  scheduledDate: today,
  difficulty: "medium" as const,
};
const goalInput = {
  type: "wish" as const,
  title: "Книга",
  condition: "",
  reward: "",
  target: 1,
  progress: 0,
  price: 10,
  repeatable: true,
};
const hash = async (value: string) =>
  createHash("sha256").update(value).digest("hex");

async function setup() {
  const db = openTestDatabase();
  await applyMigrations(db.adapter);
  const habits = new HabitRepository(db.adapter);
  await habits.create(input);
  const id = (await habits.list())[0].id;
  return { ...db, habits, id, coins: new CoinRepository(db.adapter) };
}

test("Многоразовая привычка начисляет за каждое выполнение, повторы ключей и устаревшие счётчики защищены", async () => {
  const { native, habits, id, coins } = await setup();
  try {
    assert.equal(await habits.setCount(id, today, 1, 0, "glass-1"), true);
    assert.equal(await habits.setCount(id, today, 1, 0, "glass-1"), false);
    await habits.setCount(id, today, 2, 1, "glass-2");
    await assert.rejects(
      habits.setCount(id, today, 1, 0, "stale"),
      /изменилось/,
    );
    await assert.rejects(
      habits.setCount(id, today, 3, 2, "glass-1"),
      /уже использован/,
    );
    assert.equal(completionCount((await habits.list())[0], today), 2);
    assert.equal(await coins.balance(), 20);
    await habits.setCount(id, today, 1, 2, "undo-glass-2");
    assert.equal(await coins.balance(), 10);
    await habits.setCount(id, today, 2, 1, "glass-3");
    // Повтор старого запроса после отмены и нового выполнения ничего не меняет.
    assert.equal(await habits.setCount(id, today, 1, 2, "undo-glass-2"), false);
    assert.equal(completionCount((await habits.list())[0], today), 2);
    assert.equal(await coins.balance(), 20);
  } finally {
    native.close();
  }
});

test("Отмена возвращает награду конкретного выполнения, допускает отрицательный баланс после покупки", async () => {
  const { native, adapter, habits, id, coins } = await setup();
  try {
    await habits.setCount(id, today, 1, 0, "one");
    await coins.saveRates({ low: 5, medium: 20, high: 30 });
    await habits.setCount(id, today, 2, 1, "two");
    const goals = new GoalRepository(adapter);
    await goals.create({ ...goalInput, price: 30 });
    await goals.purchase((await goals.list())[0].id, 30, "buy");
    assert.equal(await coins.balance(), 0);
    await habits.setCount(id, today, 1, 2, "undo-two");
    assert.equal(await coins.balance(), -20);
    await habits.setCount(id, today, 0, 1, "undo-one");
    assert.equal(await coins.balance(), -30);
    const reversals = (await coins.history()).filter(
      (operation) => operation.kind === "reversal",
    );
    assert.deepEqual(
      reversals.map((operation) => operation.amount),
      [-10, -20],
    );
    await assert.rejects(
      goals.purchase((await goals.list())[0].id, 30, "again"),
      /Недостаточно/,
    );
  } finally {
    native.close();
  }
});

test("Отметки, монеты и ключ запроса откатываются вместе; параллельные запросы не теряют выполнения", async () => {
  const { native, habits, id, coins } = await setup();
  try {
    native.exec(
      "CREATE TRIGGER fail_request BEFORE INSERT ON habit_mark_requests BEGIN SELECT RAISE(ABORT, 'Сбой'); END",
    );
    await assert.rejects(habits.setCount(id, today, 1, 0, "one"), /Сбой/);
    assert.equal(completionCount((await habits.list())[0], today), 0);
    assert.equal(await coins.balance(), 0);
    native.exec("DROP TRIGGER fail_request");
    const results = await Promise.allSettled([
      habits.setCount(id, today, 1, 0, "one"),
      habits.setCount(id, today, 1, 0, "other"),
    ]);
    assert.equal(
      results.filter((result) => result.status === "fulfilled").length,
      1,
    );
    assert.equal(await coins.balance(), 10);
    await assert.rejects(
      habits.setCount(id, addDays(today, 1), 1, 0, "future"),
      /Будущую/,
    );
    await assert.rejects(
      habits.setCount(id, today, -1, 1, "negative"),
      /одно выполнение/,
    );
    await habits.setCount(id, addDays(today, -2), 1, 0, "past");
    assert.equal(await coins.balance(), 20);
  } finally {
    native.close();
  }
});

test("Серия учитывает дни, профиль — каждое выполнение; обычная привычка не допускает счётчик больше одного", async () => {
  const { native, adapter, habits, id } = await setup();
  try {
    await habits.setCount(id, addDays(today, -1), 1, 0, "yesterday");
    await habits.setCount(id, today, 1, 0, "one");
    await habits.setCount(id, today, 2, 1, "two");
    await habits.setCount(id, today, 3, 2, "three");
    assert.equal(habitStats((await habits.list())[0], today).current, 2);
    const stats = calculateStatistics(
      await new StatisticsRepository(adapter).load(),
      { from: addDays(today, -1), to: today },
      today,
    );
    assert.equal(stats.doneHabits, 4);
    assert.equal(stats.days.at(-1)?.habits, 3);
    assert.equal(stats.activeDays, 2);
    await habits.create({ ...input, repeatable: false, title: "Читать" });
    const single = (await habits.list())[1];
    await habits.setCount(single.id, today, 1, 0, "read-one");
    await assert.rejects(
      habits.setCount(single.id, today, 2, 1, "read-two"),
      /Некорректное/,
    );
    // Смена типа не переписывает прежние выполнения и позволяет отменить их.
    await habits.update(id, { ...input, repeatable: false }, addDays(today, 1));
    assert.equal(completionCount((await habits.list())[0], today), 3);
    await habits.setCompleted(id, today, false);
    assert.equal(completionCount((await habits.list())[0], today), 0);
  } finally {
    native.close();
  }
});

test("Миграция 11 → 12 сохраняет отметки и журнал без новых начислений", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 11))
      native.exec(migration.sql);
    native.exec("PRAGMA user_version = 11");
    const habits = new HabitRepository(adapter);
    await habits.create(input);
    const id = (await habits.list())[0].id;
    await habits.setCompleted(id, today, true);
    const coins = new CoinRepository(adapter);
    const history = await coins.history();
    const oldData = await adapter.getAllAsync<
      Record<string, string | number | null>
    >("SELECT * FROM habit_marks");
    await applyMigrations(adapter);
    await applyMigrations(adapter);
    assert.equal((await habits.list())[0].repeatable, false);
    assert.equal(completionCount((await habits.list())[0], today), 1);
    assert.deepEqual(await coins.history(), history);
    assert.deepEqual(
      await adapter.getAllAsync(
        "SELECT habit_id, date, completed, updated_at FROM habit_marks",
      ),
      oldData,
    );
  } finally {
    native.close();
  }
});

test("Удаление и восстановление всех типов сохраняют поля, позиции, покупки, отметки и баланс", async () => {
  const { native, adapter, habits, id, coins } = await setup();
  try {
    await habits.setCount(id, today, 1, 0, "one");
    await habits.setCount(id, today, 2, 1, "two");
    const tasks = new TaskRepository(adapter);
    await tasks.create(taskInput);
    await tasks.create({ ...taskInput, title: "Вторая" });
    const task = (await tasks.list())[0];
    await tasks.setCompleted(task.id, true);
    const beforeTasks = await tasks.list();
    const beforeHabits = await habits.list();
    const goals = new GoalRepository(adapter);
    await goals.create(goalInput);
    const goal = (await goals.list())[0];
    await goals.purchase(goal.id, 10, "first");
    const beforeGoals = await goals.list();
    const history = await coins.history();
    await tasks.delete(task.id);
    await habits.remove(id);
    await goals.remove(goal.id);
    assert.equal((await tasks.list()).length, 1);
    assert.equal((await habits.list()).length, 0);
    assert.equal((await goals.list()).length, 0);
    assert.equal(
      (await new StatisticsRepository(adapter).load()).tasks.length,
      1,
    );
    await assert.rejects(tasks.setCompleted(task.id, false), /не найдена/);
    await tasks.restore(task.id);
    await tasks.restore(task.id);
    await habits.restore(id);
    await goals.restore(goal.id);
    const restored = await tasks.list();
    assert.deepEqual(
      restored.map(({ updatedAt: _updated, ...row }) => row),
      beforeTasks.map(({ updatedAt: _updated, ...row }) => row),
    );
    assert.deepEqual(await habits.list(), beforeHabits);
    assert.deepEqual(await goals.list(), beforeGoals);
    assert.deepEqual(await coins.history(), history);
    await tasks.setCompleted(task.id, false, beforeTasks[0].completedAt!);
    const count = (await coins.history()).length;
    await assert.rejects(
      tasks.setCompleted(task.id, false, beforeTasks[0].completedAt!),
      /изменена/,
    );
    assert.equal((await coins.history()).length, count);
    native
      .prepare("UPDATE goals SET deadline = ? WHERE id = ?")
      .run(addDays(today, -1), goal.id);
    await goals.list();
    await assert.rejects(goals.restore(goal.id), /истёк/);
  } finally {
    native.close();
  }
});

test("Копия сохраняет многоразовые привычки, удалённые задачи и ключи повторов; импорт схемы 11 совместим", async () => {
  const { native, adapter, habits, id, coins } = await setup();
  try {
    await habits.setCount(id, today, 1, 0, "one");
    await habits.setCount(id, today, 2, 1, "two");
    const tasks = new TaskRepository(adapter);
    await tasks.create(taskInput);
    const task = (await tasks.list())[0];
    await tasks.delete(task.id);
    const backup = new BackupRepository(adapter);
    const data = await backup.exportData();
    await backup.clear();
    await backup.restore(
      (await decodeBackup(await encodeBackup(data, hash), hash)).data,
    );
    assert.equal(completionCount((await habits.list())[0], today), 2);
    assert.equal(await coins.balance(), 20);
    assert.equal(await habits.setCount(id, today, 2, 1, "two"), false);
    assert.equal((await tasks.list()).length, 0);
    await tasks.restore(task.id);
    assert.equal((await tasks.list())[0].title, taskInput.title);
    const legacy = await backup.exportData();
    for (const row of legacy.tasks) delete row.deleted_at;
    for (const row of legacy.habits) delete row.repeatable;
    for (const row of legacy.habit_marks) delete row.count;
    // Старая схема не могла содержать несколько активных начислений на день.
    legacy.coin_operations = [];
    const { habit_mark_requests: _requests, ...legacyTables } = legacy;
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 11,
      createdAt: new Date().toISOString(),
      data: legacyTables,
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
    assert.equal((await habits.list())[0].repeatable, false);
    assert.equal(completionCount((await habits.list())[0], today), 1);
  } finally {
    native.close();
  }
});
