import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { openTestDatabase } from "./sqlite";
import { applyMigrations } from "../src/database/migrations";
import { TaskRepository } from "../src/tasks/repository";
import { HabitRepository } from "../src/habits/repository";
import { GoalRepository } from "../src/goals/repository";
import { CoinRepository } from "../src/coins/repository";
import { BackupRepository } from "../src/backup/repository";
import { StatisticsRepository } from "../src/statistics/repository";
import { activityReport } from "../src/statistics/report";
import { calculateStatistics } from "../src/statistics/model";
import { habitStats, isScheduled, countPlanned } from "../src/habits/model";
import { nextScheduledDate } from "../src/habits/details";
import { addDays, localDate } from "../src/tasks/dates";
import { markFromWidget, widgetData } from "../src/widgets/model";
import { dayRewards } from "../src/coins/dayRewards";

const today = "2026-12-26";
const weekdays = [0, 1, 2, 3, 4, 5, 6];
const task = {
  title: "Продукты",
  description: "",
  difficulty: "high" as const,
  scheduledDate: today,
  rewardOverride: 17,
  checklist: [{ id: "milk", title: "Молоко", completed: false }],
};
const habit = {
  title: "Чтение",
  difficulty: "medium" as const,
  rewardOverride: 7,
  weekdays,
  startDate: "2026-12-20",
};
async function setup(t: TestContext) {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  return {
    db: adapter,
    tasks: new TaskRepository(adapter),
    habits: new HabitRepository(adapter),
    coins: new CoinRepository(adapter),
    backup: new BackupRepository(adapter),
    stats: new StatisticsRepository(adapter),
  };
}

test("Чек-лист обновляет один повтор без монет и завершения, повторная запись безопасна", async (t) => {
  const { tasks, coins } = await setup(t);
  await tasks.create({
    ...task,
    repeat: { weekdays, endDate: addDays(today, 1) },
  });
  const [first, second] = await tasks.list(undefined, today);
  await tasks.checkItem(first.id, "milk", true);
  await tasks.checkItem(first.id, "milk", true);
  await assert.rejects(tasks.checkItem(first.id, "gone", false));
  const rows = await tasks.list(undefined, today);
  assert.equal(
    rows.find((t) => t.id === first.id)?.checklist?.[0].completed,
    true,
  );
  assert.equal(
    rows.find((t) => t.id === second.id)?.checklist?.[0].completed,
    false,
  );
  assert.equal(rows[0].completedAt, null);
  assert.equal(await coins.balance(), 0);
  await tasks.checkItem(first.id, "milk", false);
  assert.equal(
    (await tasks.list(undefined, today))[0].checklist?.[0].completed,
    false,
  );
});

test("Сумма за задачу совпадает с журналом, отмена учитывает исходное начисление", async (t) => {
  const { tasks, coins } = await setup(t);
  await tasks.create(task);
  const result = await tasks.recordCompletion(1, true);
  assert.equal(result.amount, 17);
  assert.equal((await tasks.recordCompletion(1, true)).amount, 0);
  await tasks.update(1, { ...task, rewardOverride: 0 });
  await tasks.setCompleted(1, false, result.completedAt!);
  assert.equal(await coins.balance(), 0);
  assert.equal((await tasks.recordCompletion(1, true)).amount, 0);
  assert.equal(await coins.balance(), 0);
});
test("Пауза с завтра сохраняет сегодняшнюю отметку, серию и план после восстановления", async (t) => {
  const { habits, coins, backup } = await setup(t);
  await habits.create(habit, today);
  await habits.setCompleted(1, today, true, today);
  await habits.pause(1, "2027-01-03", today);
  const copy = await backup.exportData();
  assert.equal(copy.habit_pauses[0].start_date, "2026-12-27");
  const restored = await setup(t);
  await restored.backup.restore(copy);
  const [item] = await restored.habits.list();
  assert.equal(isScheduled(item, today), true);
  assert.equal(nextScheduledDate(item, today), "2027-01-03");
  assert.equal(habitStats(item, "2027-01-02").current, 1);
  assert.equal(countPlanned(item, today, "2027-01-03"), 2);
  await assert.rejects(
    restored.habits.setCompleted(1, "2026-12-29", true, "2027-01-03"),
  );
  await restored.habits.setCompleted(1, "2027-01-03", true, "2027-01-03");
  assert.equal(
    habitStats((await restored.habits.list())[0], "2027-01-03").current,
    2,
  );
  assert.equal(await restored.coins.balance(), 14);
  assert.equal(await coins.balance(), 7);
  const broken = structuredClone(copy);
  broken.habit_pauses[0].start_date = today;
  await assert.rejects(restored.backup.restore(broken));
  assert.equal(await restored.coins.balance(), 14);
});
test("Снятая отметка не мешает паузе, досрочный выход сохраняет прошедшие выходные", async (t) => {
  const { habits, stats } = await setup(t);
  await habits.create(habit, today);
  await habits.setCompleted(1, today, true, today);
  await habits.setCompleted(1, today, false, today);
  await assert.rejects(habits.pause(1, today, today));
  await habits.pause(1, "2027-01-01", today);
  await habits.update(1, { ...habit, weekdays: [1] }, "2026-12-27", today);
  await habits.pause(1, null, "2026-12-28");
  const [item] = await habits.list();
  assert.equal(isScheduled(item, today), false);
  assert.equal(isScheduled(item, "2026-12-28"), true);
  assert.equal(countPlanned(item, today, "2026-12-28"), 1);
  const result = calculateStatistics(
    await stats.load(),
    { from: today, to: "2026-12-28" },
    "2026-12-28",
  );
  assert.equal(result.plannedHabits, 1);
  assert.equal(
    dayRewards(
      "Habits",
      today,
      [],
      [item],
      { low: 5, medium: 10, high: 20 },
      [],
    ).total,
    0,
  );
});
test("День и неделя учитывают реальную дату завершения, отметки и сохранённый опыт", async (t) => {
  const { tasks, habits, stats } = await setup(t);
  const now = localDate();
  await tasks.create({ ...task, scheduledDate: addDays(now, -1) });
  await tasks.setCompleted(1, true);
  await tasks.update(1, { ...task, difficulty: "low" });
  await habits.create(
    { ...habit, startDate: addDays(now, -10), repeatable: true },
    now,
  );
  await habits.setCount(1, now, 1, 0, "a", now);
  await habits.setCount(1, now, 2, 1, "b", now);
  const snapshot = await stats.load(true);
  for (const mode of ["day", "week"] as const) {
    const result = activityReport(snapshot, now, mode, now);
    assert.equal(result.tasks[0].title, task.title);
    assert.equal(result.habits[0].count, 2);
    assert.equal(result.stats.earned, 31);
    assert.equal(result.xp, 40);
    assert.equal(result.bestDays[0].date, now);
  }
  await tasks.setCompleted(1, false);
  assert.equal(activityReport(await stats.load(true), now, "day", now).xp, 20);
});
test("Оба виджета пропускают старые нажатия и дубли, учитывают паузу и повторы", async (t) => {
  const { db, tasks, habits, coins } = await setup(t);
  await tasks.create(task);
  await habits.create({ ...habit, repeatable: true }, today);
  const snapshot = async () =>
    widgetData(
      await tasks.list(),
      await habits.list(),
      "system",
      await coins.balance(),
      today,
      "test",
    );
  const day = (await snapshot()).days[today];
  const taskClick = day.tasks.rows[0].command;
  const habitClick = day.habits.rows[0].command;
  await assert.rejects(markFromWidget(db, taskClick, addDays(today, 1)));
  await markFromWidget(db, taskClick, today);
  await markFromWidget(db, taskClick, today);
  await markFromWidget(db, habitClick, today);
  await markFromWidget(db, habitClick, today);
  assert.equal(await coins.balance(), 24);
  const next = (await snapshot()).days[today];
  assert.equal(next.tasks.done, 1);
  assert.equal(next.habits.done, 1);
  await markFromWidget(db, next.habits.rows[0].command, today);
  assert.equal(await coins.balance(), 31);
  await habits.pause(1, addDays(today, 3), today);
  assert.equal((await snapshot()).days[addDays(today, 1)].habits.total, 0);
  await tasks.setCompleted(1, false);
  await habits.setCount(1, today, 1, 2, "undo", today);
  assert.equal(await coins.balance(), 7);
});

test("Отмена будущей паузы и выход в день начала сохраняют исходный план", async (t) => {
  const { habits, coins } = await setup(t);
  await habits.create(habit, today);
  const mark = await habits.recordCompletion(1, today, true, today);
  assert.equal(mark.amount, 7);
  await habits.pause(1, addDays(today, 3), today);
  await habits.pause(1, null, today);
  assert.equal((await habits.list())[0].pauses, undefined);
  await habits.pause(1, addDays(today, 3), today);
  await habits.pause(1, null, addDays(today, 1));
  assert.equal(isScheduled((await habits.list())[0], addDays(today, 1)), true);
  assert.equal(await coins.balance(), 7);
});

test("Виджет не отмечает уже перенесённое дело или приостановленную привычку", async (t) => {
  const { db, tasks, habits, coins } = await setup(t);
  await tasks.create(task);
  await habits.create(habit, today);
  const day = widgetData(
    await tasks.list(),
    await habits.list(),
    "light",
    0,
    today,
    "check",
  ).days[today];
  await tasks.update(1, { ...task, scheduledDate: addDays(today, 1) });
  await habits.pause(1, addDays(today, 1), today);
  await assert.rejects(markFromWidget(db, day.tasks.rows[0].command, today));
  await assert.rejects(markFromWidget(db, day.habits.rows[0].command, today));
  assert.equal(await coins.balance(), 0);
});

test("Итоги можно открыть повторно, возврат исключает покупку без изменения заработка", async (t) => {
  const { db, tasks, stats } = await setup(t);
  const now = localDate();
  const goals = new GoalRepository(db);
  await tasks.create(task);
  await tasks.setCompleted(1, true);
  await goals.create({
    type: "wish",
    price: 10,
    target: 1,
    title: "Книга",
    condition: "",
    reward: "",
    progress: 0,
  });
  await goals.purchase(1, 10, "book");
  const report = async () =>
    activityReport(await stats.load(true), now, "week", now);
  const first = await report();
  assert.equal(first.purchases, 1);
  assert.deepEqual(await report(), first);
  await goals.cancelPurchase(1, (await goals.list())[0].purchaseOperationId!);
  assert.equal((await report()).purchases, 0);
  assert.equal((await report()).stats.earned, 17);
});

test("Недельный рекорд считается один раз за привычку, первая отметка не считается побитым рекордом", async (t) => {
  const { habits, stats } = await setup(t);
  await habits.create(habit, today);
  for (const date of ["2026-12-20", "2026-12-21", "2026-12-22"])
    await habits.setCompleted(1, date, true, today);
  const snapshot = await stats.load(true);
  assert.equal(
    activityReport(snapshot, today, "week", today).records.length,
    1,
  );
  assert.equal(
    activityReport(snapshot, "2026-12-20", "week", today).records.length,
    0,
  );
});
