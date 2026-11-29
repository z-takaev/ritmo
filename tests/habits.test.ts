import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { applyMigrations } from '../src/database/migrations';
import {
  countPlanned,
  dailyProgress,
  habitsForDate,
  habitStats,
  isScheduled,
  scheduleFor,
  type Habit,
  type HabitInput,
} from '../src/habits/model';
import { HabitRepository } from '../src/habits/repository';
import { TaskRepository } from '../src/tasks/repository';
import { openTestDatabase } from './sqlite';

const today = '2026-11-29';
const input: HabitInput = {
  title: 'Читать',
  weekdays: [1, 3, 5],
  difficulty: 'medium',
  rewardOverride: null,
};

test('Привычка валидирует дни, сложность и награду, сохраняет нормализованное расписание', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new HabitRepository(adapter);
    await assert.rejects(
      repository.create({ ...input, title: '  ' }, today),
      /название/,
    );
    await assert.rejects(
      repository.create({ ...input, weekdays: [] }, today),
      /день/,
    );
    await assert.rejects(
      repository.create({ ...input, weekdays: [7] }, today),
      /день/,
    );
    await assert.rejects(
      repository.create({ ...input, rewardOverride: -1 }, today),
      /Награда/,
    );
    await assert.rejects(
      repository.create({ ...input, rewardOverride: 1.5 }, today),
      /Награда/,
    );
    assert.deepEqual(await repository.list(), []);
    await repository.create(
      { ...input, title: '  Читать  ', weekdays: [3, 1, 3], rewardOverride: 0 },
      today,
    );
    const habit = (await repository.list())[0];
    assert.equal(habit.title, 'Читать');
    assert.equal(habit.rewardOverride, 0);
    assert.deepEqual(scheduleFor(habit, today), [1, 3]);
    assert.equal(Object.hasOwn(habit, 'archivedDate'), false);
  } finally {
    native.close();
  }
});

test('Новая привычка допускает прошлые даты; отметки и отмены идемпотентны, вне расписания и в будущем запрещены', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new HabitRepository(adapter);
    await repository.create(input, today);
    const { id } = (await repository.list())[0];
    assert.equal(
      await repository.setCompleted(id, '2026-11-23', true, today),
      true,
    );
    const original = native
      .prepare('SELECT updated_at FROM habit_marks WHERE habit_id = ?')
      .get(id)?.updated_at;
    assert.equal(
      await repository.setCompleted(id, '2026-11-23', true, today),
      false,
    );
    assert.equal(
      native
        .prepare('SELECT updated_at FROM habit_marks WHERE habit_id = ?')
        .get(id)?.updated_at,
      original,
    );
    await assert.rejects(
      repository.setCompleted(id, '2026-11-24', true, today),
      /не запланирована/,
    );
    await assert.rejects(
      repository.setCompleted(id, '2026-11-30', true, today),
      /Будущую/,
    );
    await assert.rejects(
      repository.setCompleted(id, '2026-02-30', true, today),
      /дата/,
    );
    assert.equal(
      await repository.setCompleted(id, '2026-11-23', false, today),
      true,
    );
    assert.equal(
      await repository.setCompleted(id, '2026-11-23', false, today),
      false,
    );
    const habit = (await repository.list())[0];
    assert.deepEqual(habit.marks, [{ date: '2026-11-23', completed: false }]);
    assert.equal(countPlanned(habit, '2026-11-23', today), 3);
  } finally {
    native.close();
  }
});

test('Редактирование с завтрашнего дня сохраняет прежнее расписание и прошлые отметки', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new HabitRepository(adapter);
    await repository.create(input, today);
    const { id } = (await repository.list())[0];
    await repository.setCompleted(id, '2026-11-25', true, today);
    await repository.update(
      id,
      {
        ...input,
        title: 'Читать книгу',
        weekdays: [2],
        difficulty: 'high',
        rewardOverride: 25,
      },
      '2026-11-30',
      today,
    );
    const habit = (await repository.list())[0];
    assert.deepEqual(scheduleFor(habit, '2026-11-25'), [1, 3, 5]);
    assert.deepEqual(scheduleFor(habit, '2026-12-01'), [2]);
    assert.equal(isScheduled(habit, '2026-11-30'), false);
    assert.equal(habit.marks[0].completed, true);
    assert.equal(habit.difficulty, 'high');
    assert.equal(habit.rewardOverride, 25);
    await assert.rejects(
      repository.update(id, input, '2026-11-28', today),
      /прошлое/,
    );
    assert.deepEqual((await repository.list())[0], habit);
  } finally {
    native.close();
  }
});

test('Сбой сохранения расписания откатывает создание и изменение привычки целиком', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new HabitRepository(adapter);
    native.exec(
      "CREATE TRIGGER reject_schedule BEFORE INSERT ON habit_schedules BEGIN SELECT RAISE(ABORT, 'Сбой расписания'); END;",
    );
    await assert.rejects(repository.create(input, today), /Сбой расписания/);
    assert.deepEqual(await repository.list(), []);
    native.exec('DROP TRIGGER reject_schedule');
    await repository.create(input, today);
    const habit = (await repository.list())[0];
    native.exec(
      "CREATE TRIGGER reject_schedule BEFORE INSERT ON habit_schedules BEGIN SELECT RAISE(ABORT, 'Сбой расписания'); END;",
    );
    await assert.rejects(
      repository.update(
        habit.id,
        { ...input, title: 'Другое', difficulty: 'high' },
        '2026-11-30',
        today,
      ),
      /Сбой расписания/,
    );
    assert.deepEqual((await repository.list())[0], habit);
  } finally {
    native.close();
  }
});

test('Старые архивные привычки доступны без потери отметок и данных SQLite', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new HabitRepository(adapter);
    await repository.create(input, today);
    const { id } = (await repository.list())[0];
    await repository.setCompleted(id, '2026-11-27', true, today);
    native
      .prepare("UPDATE habits SET archived_date = '2026-11-27' WHERE id = ?")
      .run(id);
    const habits = await repository.list();
    assert.equal(habits.length, 1);
    assert.equal(Object.hasOwn(habits[0], 'archivedDate'), false);
    assert.equal(habits[0].marks[0].completed, true);
    assert.equal(habitsForDate(habits, '2026-11-30').length, 1);
    assert.equal(isScheduled(habits[0], '2026-11-30'), true);
    assert.equal(countPlanned(habits[0], '2026-11-23', '2026-11-30'), 4);
    assert.equal(
      await repository.setCompleted(id, '2026-11-27', false, today),
      true,
    );
    await repository.update(
      id,
      { ...input, title: 'Читать книгу' },
      '2026-11-30',
      today,
    );
    assert.equal((await repository.list())[0].title, 'Читать книгу');
    assert.equal(
      native.prepare('SELECT archived_date FROM habits WHERE id = ?').get(id)
        ?.archived_date,
      '2026-11-27',
    );
  } finally {
    native.close();
  }
});

test('Привычка, расписание и отметки сохраняются после открытия файла', async () => {
  const directory = mkdtempSync(path.join(process.cwd(), '.migration-test-'));
  const filename = path.join(directory, 'habits.db');
  let database = openTestDatabase(filename);
  try {
    await applyMigrations(database.adapter);
    let repository = new HabitRepository(database.adapter);
    await repository.create({ ...input, rewardOverride: 40 }, today);
    const id = (await repository.list())[0].id;
    await repository.setCompleted(id, '2026-11-27', true, today);
    const before = await repository.list();
    database.native.close();
    database = openTestDatabase(filename);
    await applyMigrations(database.adapter);
    repository = new HabitRepository(database.adapter);
    assert.deepEqual(await repository.list(), before);
  } finally {
    database.native.close();
    rmSync(directory, { recursive: true });
  }
});

const fixture: Habit = {
  id: 1,
  title: 'Читать',
  difficulty: 'medium',
  rewardOverride: null,
  createdDate: '2026-11-23',
  schedules: [{ effectiveFrom: '0001-01-01', weekdays: [1, 3, 5] }],
  marks: ['2026-11-23', '2026-11-25', '2026-11-27'].map((date) => ({
    date,
    completed: true,
  })),
};
test('Серии игнорируют незапланированные дни, учитывают пропуск и дают время на выполнение сегодня', () => {
  assert.deepEqual(habitStats(fixture, today), {
    completed: 3,
    total: 3,
    percent: 100,
    current: 3,
    best: 3,
  });
  assert.deepEqual(habitStats(fixture, '2026-11-30'), {
    completed: 3,
    total: 4,
    percent: 75,
    current: 3,
    best: 3,
  });
  assert.equal(habitStats(fixture, '2026-12-01').current, 0);
  const missed = {
    ...fixture,
    marks: fixture.marks.filter((mark) => mark.date !== '2026-11-25'),
  };
  assert.deepEqual(habitStats(missed, today), {
    completed: 2,
    total: 3,
    percent: 67,
    current: 1,
    best: 1,
  });
  assert.equal(countPlanned(fixture, '2026-11-23', '2026-12-06'), 6);
});

test('Пересчёт не теряет отметку при изменении расписания, задняя дата расширяет период статистики', () => {
  const habit = {
    ...fixture,
    createdDate: today,
    schedules: [...fixture.schedules, { effectiveFrom: today, weekdays: [0] }],
    marks: [...fixture.marks, { date: today, completed: true }],
  };
  assert.deepEqual(habitStats(habit, today), {
    completed: 4,
    total: 4,
    percent: 100,
    current: 4,
    best: 4,
  });
  const removed = {
    ...habit,
    schedules: [
      ...fixture.schedules,
      { effectiveFrom: '2026-11-27', weekdays: [0] },
    ],
  };
  assert.equal(isScheduled(removed, '2026-11-27'), true);
  assert.equal(countPlanned(removed, '2026-11-23', today), 4);
  assert.equal(habitStats(removed, today).percent, 100);
});

test('Дневной прогресс объединяет задачи и запланированные привычки', async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter);
    await tasks.create({
      title: 'Задача',
      description: '',
      scheduledDate: '2026-11-27',
    });
    const list = await tasks.list();
    assert.deepEqual(dailyProgress(list, [fixture], '2026-11-27'), {
      completed: 1,
      total: 2,
      percent: 50,
    });
    await tasks.setCompleted(list[0].id, true);
    assert.deepEqual(
      dailyProgress(await tasks.list(), [fixture], '2026-11-27'),
      { completed: 2, total: 2, percent: 100 },
    );
    assert.deepEqual(dailyProgress([], [fixture], '2026-11-28'), {
      completed: 0,
      total: 0,
      percent: 0,
    });
  } finally {
    native.close();
  }
});
