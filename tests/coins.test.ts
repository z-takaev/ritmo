import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { CoinRepository } from '../src/coins/repository';
import { applyMigrations, migrations } from '../src/database/migrations';
import { HabitRepository } from '../src/habits/repository';
import { TaskRepository } from '../src/tasks/repository';
import { openTestDatabase } from './sqlite';

const today = '2026-11-29';
const taskInput = {
  title: 'Задача',
  description: '',
  scheduledDate: today,
};
const habitInput = {
  title: 'Привычка',
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  difficulty: 'medium' as const,
  rewardOverride: null,
};

test('Тарифы 5/10/20, повторные отметки и отмены не дублируют монеты', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      coins = new CoinRepository(adapter);
    assert.deepEqual(await coins.rates(), { low: 5, medium: 10, high: 20 });
    assert.equal(await coins.balance(), 0);
    for (const difficulty of ['low', 'medium', 'high'] as const)
      await tasks.create({ ...taskInput, difficulty });
    const list = await tasks.list();
    for (const task of list) {
      assert.equal(await tasks.setCompleted(task.id, true), true);
      assert.equal(await tasks.setCompleted(task.id, true), false);
    }
    assert.equal(await coins.balance(), 35);
    assert.equal((await coins.history()).length, 3);
    await tasks.setCompleted(list[1].id, false);
    await tasks.setCompleted(list[1].id, false);
    assert.equal(await coins.balance(), 25);
    const history = await coins.history();
    assert.equal(history.length, 4);
    assert.equal(history[0].amount, -10);
    assert.equal(
      history[0].reversesId,
      history.find(
        (entry) => entry.sourceId === list[1].id && entry.kind === 'earn',
      )?.id,
    );
  } finally {
    native.close();
  }
});

test('Смена тарифа, сложности и названия не переписывает прошлое; отмена возвращает исходную сумму', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      coins = new CoinRepository(adapter);
    await tasks.create({ ...taskInput, difficulty: 'low' });
    const id = (await tasks.list())[0].id;
    await tasks.setCompleted(id, true);
    const original = (await coins.history())[0];
    await coins.saveRates({ low: 50, medium: 100, high: 200 });
    await tasks.update(id, {
      ...taskInput,
      title: 'Новое название',
      difficulty: 'high',
    });
    await tasks.setCompleted(id, true);
    assert.equal(await coins.balance(), 5);
    assert.deepEqual((await coins.history())[0], original);
    await tasks.setCompleted(id, false);
    assert.equal(await coins.balance(), 0);
    assert.equal((await coins.history())[0].amount, -5);
    await tasks.setCompleted(id, true);
    assert.equal(await coins.balance(), 200);
    assert.equal((await coins.history())[0].label, 'Новое название');
    assert.equal((await coins.history()).at(-1)?.label, taskInput.title);
  } finally {
    native.close();
  }
});

test('Индивидуальная награда задачи и привычки переопределяет тариф, включая нулевую', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      habits = new HabitRepository(adapter),
      coins = new CoinRepository(adapter);
    await tasks.create({
      ...taskInput,
      difficulty: 'high',
      rewardOverride: 19,
    });
    const id = (await tasks.list())[0].id;
    await tasks.setCompleted(id, true);
    await tasks.update(id, {
      ...taskInput,
      difficulty: 'high',
      rewardOverride: 7,
    });
    assert.equal(await coins.balance(), 19);
    await tasks.setCompleted(id, false);
    assert.equal(await coins.balance(), 0);
    await tasks.setCompleted(id, true);
    assert.equal(await coins.balance(), 7);
    await habits.create({ ...habitInput, rewardOverride: 0 }, today);
    const habitId = (await habits.list())[0].id;
    await habits.setCompleted(habitId, today, true, today);
    assert.equal(await coins.balance(), 7);
    assert.equal((await coins.history())[0].amount, 0);
    await habits.setCompleted(habitId, today, false, today);
    assert.equal((await coins.history())[0].kind, 'reversal');
    await assert.rejects(
      tasks.create({ ...taskInput, rewardOverride: -1 }),
      /Награда/,
    );
    await assert.rejects(
      tasks.create({ ...taskInput, rewardOverride: 1.5 }),
      /Награда/,
    );
  } finally {
    native.close();
  }
});

test('Сбой журнала откатывает выполнение задачи, привычки и отмену вместе с монетами', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      habits = new HabitRepository(adapter),
      coins = new CoinRepository(adapter);
    await tasks.create(taskInput);
    await habits.create(habitInput, today);
    const taskId = (await tasks.list())[0].id,
      habitId = (await habits.list())[0].id;
    native.exec(
      "CREATE TRIGGER fail_coin BEFORE INSERT ON coin_operations BEGIN SELECT RAISE(ABORT, 'Сбой журнала'); END;",
    );
    await assert.rejects(tasks.setCompleted(taskId, true), /Сбой журнала/);
    await assert.rejects(
      habits.setCompleted(habitId, today, true, today),
      /Сбой журнала/,
    );
    assert.equal((await tasks.list())[0].completedAt, null);
    assert.deepEqual((await habits.list())[0].marks, []);
    assert.equal(await coins.balance(), 0);
    native.exec('DROP TRIGGER fail_coin');
    await tasks.setCompleted(taskId, true);
    const timestamp = (await tasks.list())[0].completedAt;
    native.exec(
      "CREATE TRIGGER fail_coin BEFORE INSERT ON coin_operations BEGIN SELECT RAISE(ABORT, 'Сбой журнала'); END;",
    );
    await assert.rejects(tasks.setCompleted(taskId, false), /Сбой журнала/);
    assert.equal((await tasks.list())[0].completedAt, timestamp);
    assert.equal(await coins.balance(), 10);
    assert.equal((await coins.history()).length, 1);
  } finally {
    native.close();
  }
});

test('Конкурентные отметки задачи и привычки сериализуются без дубликатов и потерь', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      habits = new HabitRepository(adapter),
      coins = new CoinRepository(adapter);
    await tasks.create(taskInput);
    await habits.create(habitInput, today);
    const taskId = (await tasks.list())[0].id,
      habitId = (await habits.list())[0].id;
    const results = await Promise.all([
      tasks.setCompleted(taskId, true),
      tasks.setCompleted(taskId, true),
      habits.setCompleted(habitId, today, true, today),
      habits.setCompleted(habitId, today, true, today),
    ]);
    assert.deepEqual(results, [true, false, true, false]);
    assert.equal(await coins.balance(), 20);
    assert.equal((await coins.history()).length, 2);
  } finally {
    native.close();
  }
});

test('Списание проверяет баланс и ключ, отмена после траты сохраняет точную компенсацию', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      coins = new CoinRepository(adapter);
    await assert.rejects(coins.spend(1, 'first', 'Награда'), /Недостаточно/);
    await tasks.create({ ...taskInput, rewardOverride: 100 });
    const id = (await tasks.list())[0].id;
    await tasks.setCompleted(id, true);
    assert.deepEqual(
      await Promise.all([
        coins.spend(80, 'purchase-1', 'Награда'),
        coins.spend(80, 'purchase-1', 'Награда'),
      ]),
      [true, false],
    );
    assert.equal(await coins.balance(), 20);
    await assert.rejects(
      coins.spend(81, 'purchase-1', 'Награда'),
      /уже использован/,
    );
    await tasks.setCompleted(id, false);
    assert.equal(await coins.balance(), -80);
    await assert.rejects(
      coins.spend(1, 'purchase-2', 'Другая'),
      /Недостаточно/,
    );
    await tasks.setCompleted(id, true);
    assert.equal(await coins.balance(), 20);
    assert.equal(
      (await coins.history()).filter((entry) => entry.kind === 'spend').length,
      1,
    );
  } finally {
    native.close();
  }
});

test('Миграция не начисляет за старые выполнения; их отмена не списывает невыданные монеты', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 5))
      native.exec(migration.sql);
    native.exec(`PRAGMA user_version = 5;
      INSERT INTO tasks (title, completed_at, created_at, updated_at) VALUES ('Старая', '2026-11-28T00:00:00Z', '2026-11-28T00:00:00Z', '2026-11-28T00:00:00Z');
      INSERT INTO habits (title, created_date, created_at, updated_at) VALUES ('Старая привычка', '2026-11-28', '2026-11-28T00:00:00Z', '2026-11-28T00:00:00Z');
      INSERT INTO habit_schedules VALUES (1, '0001-01-01', '[0,1,2,3,4,5,6]');
      INSERT INTO habit_marks VALUES (1, '2026-11-28', 1, '2026-11-28T00:00:00Z');`);
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      habits = new HabitRepository(adapter),
      coins = new CoinRepository(adapter);
    assert.equal(await coins.balance(), 0);
    await tasks.setCompleted(1, true);
    await habits.setCompleted(1, '2026-11-28', true, today);
    await tasks.setCompleted(1, false);
    await habits.setCompleted(1, '2026-11-28', false, today);
    assert.deepEqual(await coins.history(), []);
    await tasks.setCompleted(1, true);
    await habits.setCompleted(1, '2026-11-28', true, today);
    assert.equal(await coins.balance(), 20);
  } finally {
    native.close();
  }
});

test('Настройки сохраняются атомарно, недопустимая сумма не меняет выполнение', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      coins = new CoinRepository(adapter);
    native.exec(
      "CREATE TRIGGER fail_rate BEFORE UPDATE ON coin_rates WHEN NEW.difficulty = 'high' BEGIN SELECT RAISE(ABORT, 'Сбой тарифа'); END;",
    );
    await assert.rejects(
      coins.saveRates({ low: 1, medium: 2, high: 3 }),
      /Сбой тарифа/,
    );
    assert.deepEqual(await coins.rates(), { low: 5, medium: 10, high: 20 });
    await assert.rejects(
      coins.saveRates({ low: -1, medium: 2, high: 3 }),
      /целым/,
    );
    await tasks.create({
      ...taskInput,
      rewardOverride: Number.MAX_SAFE_INTEGER,
    });
    await tasks.create(taskInput);
    const list = await tasks.list();
    await tasks.setCompleted(list[0].id, true);
    await assert.rejects(tasks.setCompleted(list[1].id, true), /диапазон/);
    assert.equal((await tasks.list())[1].completedAt, null);
    assert.equal(await coins.balance(), Number.MAX_SAFE_INTEGER);
  } finally {
    native.close();
  }
});

test('Журнал, тарифы, баланс и отмена восстанавливаются после открытия файла', async () => {
  const directory = mkdtempSync(path.join(process.cwd(), '.migration-test-'));
  const filename = path.join(directory, 'coins.db');
  let database = openTestDatabase(filename);
  try {
    await applyMigrations(database.adapter);
    let tasks = new TaskRepository(database.adapter),
      coins = new CoinRepository(database.adapter);
    await tasks.create({ ...taskInput, rewardOverride: 17 });
    const id = (await tasks.list())[0].id;
    await tasks.setCompleted(id, true);
    await coins.saveRates({ low: 1, medium: 2, high: 3 });
    const history = await coins.history();
    database.native.close();
    database = openTestDatabase(filename);
    await applyMigrations(database.adapter);
    tasks = new TaskRepository(database.adapter);
    coins = new CoinRepository(database.adapter);
    assert.equal(await coins.balance(), 17);
    assert.deepEqual(await coins.history(), history);
    assert.deepEqual(await coins.rates(), { low: 1, medium: 2, high: 3 });
    await tasks.setCompleted(id, false);
    assert.equal(await coins.balance(), 0);
    assert.equal((await coins.history())[0].amount, -17);
  } finally {
    database.native.close();
    rmSync(directory, { recursive: true });
  }
});

test('Удаление привычки скрывает её и сохраняет историю монет; порядок фильтра не сдвигает скрытые привычки', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const habits = new HabitRepository(adapter),
      coins = new CoinRepository(adapter);
    for (const title of ['А', 'Б', 'В'])
      await habits.create({ ...habitInput, title }, today);
    const original = await habits.list();
    await habits.reorder([original[2].id, original[0].id]);
    assert.deepEqual(
      (await habits.list()).map((habit) => habit.title),
      ['В', 'Б', 'А'],
    );
    await habits.setCompleted(original[2].id, today, true, today);
    const history = await coins.history();
    await habits.remove(original[2].id);
    await habits.remove(original[2].id);
    assert.deepEqual(
      (await habits.list()).map((habit) => habit.title),
      ['Б', 'А'],
    );
    assert.equal(await coins.balance(), 10);
    assert.deepEqual(await coins.history(), history);
    await assert.rejects(
      habits.setCompleted(original[2].id, today, false, today),
      /недоступна/,
    );
    await assert.rejects(
      habits.reorder([original[0].id, original[2].id]),
      /изменился/,
    );
    assert.deepEqual(
      (await habits.list()).map((habit) => habit.title),
      ['Б', 'А'],
    );
  } finally {
    native.close();
  }
});
