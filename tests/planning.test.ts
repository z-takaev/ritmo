import assert from "node:assert/strict";
import { test } from "node:test";
import { desiredReminders } from "../src/reminders/model";
import { openTestDatabase } from "./sqlite";
import { applyMigrations, migrations } from "../src/database/migrations";
import { HabitRepository } from "../src/habits/repository";
import { habitStats, isScheduled, trackingStart } from "../src/habits/model";
import { TaskRepository } from "../src/tasks/repository";
import { addDays, localDate, parseDate } from "../src/tasks/dates";
import { compactSeries } from "../src/tasks/model";
import { BackupRepository } from "../src/backup/repository";
import { CoinRepository } from "../src/coins/repository";

import { StatisticsRepository } from "../src/statistics/repository";
import { levelProgress } from "../src/statistics/experience";
import { dayRewards } from "../src/coins/dayRewards";
import { decodeBackup } from "../src/backup/model";

const today = localDate();
const tomorrow = addDays(today, 1);
const task = {
  title: "План",
  description: "",
  scheduledDate: today,
  difficulty: "high" as const,
};
const week = [0, 1, 2, 3, 4, 5, 6];

test("Начало привычки включительно, без пропусков до старта, с защитой истории", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const habits = new HabitRepository(adapter);
  const input = {
    title: "Бег",
    difficulty: "medium" as const,
    weekdays: week,
    rewardOverride: null,
    startDate: tomorrow,
  };
  await habits.create(input);
  const [habit] = await habits.list();
  assert.equal(isScheduled(habit, today), false);
  assert.equal(isScheduled(habit, tomorrow), true);
  assert.equal(habitStats(habit, today).total, 0);
  await assert.rejects(
    habits.setCompleted(habit.id, today, true),
    /не запланирована/,
  );
  await habits.update(
    habit.id,
    { ...input, startDate: addDays(today, -3) },
    tomorrow,
  );
  assert.equal(trackingStart((await habits.list())[0]), addDays(today, -3));
  await habits.setCompleted(habit.id, today, true);
  await assert.rejects(
    habits.update(habit.id, input, tomorrow),
    /первого выполнения/,
  );
});

test("Набор дат атомарен и создаёт независимые задачи", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const tasks = new TaskRepository(adapter);
  await assert.rejects(tasks.create({ ...task, dates: [today, "9999-13-40"] }));
  assert.deepEqual(await tasks.list(), []);
  await tasks.create({ ...task, dates: [today, tomorrow, today] });
  const rows = await tasks.list();
  assert.equal(rows.length, 2);
  await tasks.setCompleted(rows[0].id, true);
  assert.equal((await tasks.list())[1].completedAt, null);
});

test("Серия сохраняет исключения, пропуски, чек-листы, историю, восстановление и границу окончания", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const tasks = new TaskRepository(adapter);
  const backup = new BackupRepository(adapter);
  const end = addDays(today, 21);
  await tasks.create({
    ...task,
    scheduledDate: addDays(today, -7),
    reminderTime: "12:00",
    checklist: [{ id: "1", title: "Прочитать", completed: true }],
    repeat: { weekdays: [parseDate(today).getDay()], endDate: end },
  });
  const rows = await tasks.list();
  assert.equal(rows.length, 5);
  assert.equal(compactSeries(rows, today).length, 2);
  assert.equal(rows[1].checklist?.[0].completed, false);
  await assert.rejects(
    tasks.update(rows[1].id, { ...rows[1], scheduledDate: end }),
    /уже есть/,
  );
  await tasks.update(rows[1].id, { ...rows[1], scheduledDate: tomorrow });
  await tasks.setCompleted(rows[2].id, true);
  assert.equal(await tasks.setCompleted(rows[2].id, true), false);
  await tasks.update(
    rows[1].id,
    { ...rows[1], scheduledDate: tomorrow, title: "Новый план" },
    true,
  );
  await tasks.delete(rows[3].id);
  const data = await backup.exportData();
  await backup.restore(data);
  const after = await tasks.list();
  assert.equal(after.length, 4);
  assert.equal(after[1].scheduledDate, tomorrow);
  assert.equal(after[1].reminderTime, "12:00");
  assert.equal(after[2].title, "План");
  assert.equal(after[3].title, "Новый план");
  const undo = await tasks.deleteFollowing(rows[1].id);
  assert.equal((await tasks.list()).length, 2);
  await undo();
  assert.deepEqual(
    (await tasks.list()).map((row) => row.id),
    after.map((row) => row.id),
  );
  assert.equal(await new CoinRepository(adapter).balance(), 20);
});

test("Бессрочная серия открывает дальний месяц без заполнения промежуточных лет", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const tasks = new TaskRepository(adapter);
  await tasks.create({ ...task, repeat: { weekdays: week, endDate: null } });
  const future = addDays(today, 3650);
  const rows = await tasks.list(future);
  assert.ok(rows.some((row) => row.scheduledDate === future));
  assert.ok(rows.length < 90);
  assert.equal((await tasks.list(future)).length, rows.length);
  assert.equal(compactSeries(rows, today).length, 1);
});

test("Опыт и награда за день учитывают исходную сложность и сумму, включая нулевую", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const tasks = new TaskRepository(adapter);
  const coins = new CoinRepository(adapter);
  const xp = async () =>
    (await new StatisticsRepository(adapter).load()).experience;
  const rewards = async () =>
    dayRewards(
      "Tasks",
      today,
      await tasks.list(),
      [],
      await coins.rates(),
      await coins.history(),
    );
  await tasks.create({ ...task, rewardOverride: 37 });
  await tasks.create({ ...task, difficulty: "low", rewardOverride: 0 });
  const [first, second] = await tasks.list();
  await tasks.setCompleted(first.id, true);
  await tasks.setCompleted(first.id, true);
  await tasks.update(first.id, {
    ...task,
    difficulty: "low",
    rewardOverride: 2,
  });
  assert.equal(await xp(), 20);
  assert.deepEqual(await rewards(), {
    total: 2,
    completed: 1,
    percent: 50,
    earned: 37,
    available: 37,
  });
  await coins.spend(37, "test", "Награда");
  assert.equal(await xp(), 20);
  await tasks.setCompleted(second.id, true);
  assert.equal(await xp(), 25);
  assert.equal((await rewards()).percent, 100);
  await tasks.setCompleted(first.id, false);
  assert.equal(await xp(), 5);
  assert.equal(await coins.balance(), -37);
  assert.equal((await rewards()).available, 2);
  await tasks.delete(second.id);
  assert.equal(await xp(), 5);
  await tasks.restore(second.id);
  assert.equal(await xp(), 5);
});

test("Многоразовая привычка сохраняет XP каждой отметки, отмена снимает последнюю", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const habits = new HabitRepository(adapter);
  const coins = new CoinRepository(adapter);
  const backup = new BackupRepository(adapter);
  const xp = async () =>
    (await new StatisticsRepository(adapter).load()).experience;
  const input = {
    title: "Бег",
    startDate: today,
    repeatable: true,
    difficulty: "medium" as const,
    rewardOverride: null,
    weekdays: week,
  };
  await habits.create(input);
  const [{ id }] = await habits.list();
  await habits.setCount(id, today, 1, 0, "a");
  await habits.update(id, { ...input, difficulty: "high" }, tomorrow);
  await habits.setCount(id, today, 2, 1, "b");
  await habits.setCount(id, today, 2, 1, "b");
  assert.equal(await xp(), 30);
  const rewards = dayRewards(
    "Habits",
    today,
    [],
    await habits.list(),
    await coins.rates(),
    await coins.history(),
  );
  assert.deepEqual(rewards, {
    completed: 1,
    total: 1,
    percent: 100,
    earned: 30,
    available: 30,
  });
  await backup.restore(await backup.exportData());
  await habits.setCount(id, today, 1, 2, "c");
  assert.equal(await xp(), 10);
  await habits.remove(id);
  assert.equal(await xp(), 10);
  await habits.restore(id);
  await habits.setCompleted(id, today, false);
  assert.equal(await xp(), 0);
});

test("Уровни переходят по точной границе, начиная с девятого требуется 500 XP", () => {
  assert.equal(levelProgress(0).level, 1);
  assert.equal(levelProgress(99).remaining, 1);
  assert.deepEqual(levelProgress(100), {
    level: 2,
    earned: 0,
    required: 150,
    remaining: 150,
  });
  assert.deepEqual(levelProgress(2200), {
    level: 9,
    earned: 0,
    required: 500,
    remaining: 500,
  });
  assert.equal(levelProgress(2700).level, 10);
  assert.equal(levelProgress(3201).earned, 1);
});

test("Схема 17 и старая копия получают опыт за ранее выполненное без новых монет", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  for (const migration of migrations.filter((item) => item.version <= 17))
    native.exec(migration.sql);
  native.exec("PRAGMA user_version=17");
  const tasks = new TaskRepository(adapter);
  const habits = new HabitRepository(adapter);
  const backup = new BackupRepository(adapter);
  await tasks.create(task);
  await tasks.setCompleted(1, true);
  await tasks.delete(1);
  await habits.create({
    title: "Прогулка",
    repeatable: true,
    difficulty: "low",
    rewardOverride: 0,
    weekdays: week,
  });
  await habits.setCount(1, today, 1, 0, "one");
  await habits.setCount(1, today, 2, 1, "two");
  const data = await backup.exportData();
  const { task_series: _series, ...old } = data;
  for (const row of old.tasks) {
    delete row.completion_xp;
    delete row.series_id;
    delete row.occurrence_date;
  }
  for (const row of old.habit_marks) delete row.mark_xp;
  const payload = {
    app: "ritmo",
    version: 1,
    schemaVersion: 17,
    createdAt: new Date().toISOString(),
    data: old,
  };
  const hash = async (value: string) => String(value.length);
  const encoded = JSON.stringify({
    payload,
    checksum: await hash(JSON.stringify(payload)),
  });
  await applyMigrations(adapter);
  const stats = new StatisticsRepository(adapter);
  assert.equal((await stats.load()).experience, 30);
  await backup.restore((await decodeBackup(encoded, hash)).data);
  assert.equal((await stats.load()).experience, 30);
  assert.equal(await new CoinRepository(adapter).balance(), 20);
});

test("Изменение серии сохраняет уже выполненные дни и отдельные чек-листы, отключение останавливает повторы", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const tasks = new TaskRepository(adapter);
  const checklist = [{ id: "1", title: "Взять форму", completed: false }];
  await tasks.create({
    ...task,
    checklist,
    repeat: { weekdays: week, endDate: addDays(today, 10) },
  });
  const [first, second, third] = await tasks.list();
  await tasks.setCompleted(second.id, true);
  await tasks.update(third.id, {
    ...third,
    checklist: [{ ...checklist[0], completed: true }],
  });
  await tasks.update(first.id, { ...first, title: "Йога" }, true);
  assert.equal((await tasks.list())[2].checklist?.[0].completed, true);
  await tasks.update(
    first.id,
    {
      ...first,
      changeRule: {
        weekdays: [parseDate(today).getDay()],
        endDate: addDays(today, 14),
      },
    },
    true,
  );
  assert.deepEqual(
    (await tasks.list()).map((row) => row.scheduledDate),
    [today, tomorrow, addDays(today, 7), addDays(today, 14)],
  );
  await tasks.update(first.id, { ...first, changeRule: null }, true);
  const rows = await tasks.list();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].seriesId, undefined);
  assert.ok(rows[1].completedAt);
  assert.equal((await new StatisticsRepository(adapter).load()).experience, 20);
});

test("Повреждённые XP и расписание не перезаписывают действующую базу", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const tasks = new TaskRepository(adapter);
  const backup = new BackupRepository(adapter);
  await tasks.create({
    ...task,
    repeat: { weekdays: week, endDate: tomorrow },
  });
  const original = await backup.exportData();
  const bad = structuredClone(original);
  bad.tasks[0].completion_xp = 20;
  await assert.rejects(backup.restore(bad));
  const invalid = structuredClone(original);
  invalid.task_series[0].weekdays = "[]";
  await assert.rejects(backup.restore(invalid));
  assert.deepEqual(await backup.exportData(), original);
});

test("Перенос обновляет время одного уведомления, дальний месяц не переполняет очередь", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const tasks = new TaskRepository(adapter);
  await tasks.create({
    ...task,
    scheduledDate: tomorrow,
    reminderTime: "17:30",
    repeat: { weekdays: week, endDate: null },
  });
  const rows = await tasks.list(addDays(today, 400));
  const reminders = desiredReminders(rows);
  assert.equal(reminders.length, 35);
  const [first, second] = rows;
  await tasks.delete(second.id);
  await tasks.update(first.id, {
    ...first,
    scheduledDate: second.scheduledDate,
  });
  const after = desiredReminders(await tasks.list());
  assert.equal(after[0].identifier, reminders[0].identifier);
  assert.equal(after[0].timestamp, reminders[1].timestamp);
  assert.equal(
    new Set(after.map((item) => item.identifier)).size,
    after.length,
  );
});

test("Повторы через Новый год сохраняют пропущенные дни при повторном открытии", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  const start = String(parseDate(today).getFullYear() + 1) + "-12-30";
  const end = addDays(start, 4);
  await new TaskRepository(adapter).create({
    ...task,
    scheduledDate: start,
    repeat: { weekdays: week, endDate: end },
  });
  const reopened = new TaskRepository(adapter);
  const rows = await reopened.list(end, end);
  assert.equal(rows.length, 5);
  assert.equal(compactSeries(rows, end).length, 5);
  assert.equal(rows[4].scheduledDate, end);
});
