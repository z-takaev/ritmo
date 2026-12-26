import {
  ensureReminderPermission,
  manageReminderPermission,
} from "../src/reminders/permissions";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  desiredReminders,
  reconcileReminders,
  reminderTimestamp,
  type Reminder,
  type ReminderAdapter,
} from "../src/reminders/model";
import { applyMigrations, migrations } from "../src/database/migrations";
import { SettingsRepository } from "../src/settings/repository";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";
const now = new Date(2026, 10, 29, 12).getTime();
const task = {
  id: 1,
  title: "Прогулка",
  scheduledDate: "2026-11-29",
  completedAt: null,
  reminderTime: "18:30",
};

test("Напоминание использует локальное время, прошлое и выполненные задачи исключены", () => {
  const date = new Date(reminderTimestamp("2026-11-29", "18:30"));
  assert.equal(date.getHours(), 18);
  assert.equal(date.getMinutes(), 30);
  assert.equal(desiredReminders([task], now).length, 1);
  assert.deepEqual(
    desiredReminders(
      [
        { ...task, completedAt: new Date(now).toISOString() },
        { ...task, scheduledDate: null },
        { ...task, reminderTime: null },
        { ...task, reminderTime: "10:00" },
      ],
      now,
    ),
    [],
  );
  assert.throws(() => reminderTimestamp("2026-11-29", "25:00"), /время/);
});

test("Синхронизация не дублирует, обновляет перенос, отменяет удалённое и не трогает чужие уведомления", async () => {
  const scheduled = new Map<string, Reminder>();
  const cancelled: string[] = [];
  let count = 0;
  const adapter: ReminderAdapter = {
    list: async () => [...scheduled.values()],
    permitted: async () => true,
    cancel: async (id) => {
      cancelled.push(id);
      scheduled.delete(id);
    },
    schedule: async (reminder) => {
      count++;
      scheduled.set(reminder.identifier, reminder);
    },
  };
  const desired = desiredReminders([task], now);
  scheduled.set("unrelated", {
    identifier: "unrelated",
    title: "",
    timestamp: now,
  });
  await reconcileReminders(adapter, desired);
  await reconcileReminders(adapter, desired);
  assert.equal(count, 1);
  await reconcileReminders(adapter, [
    { ...desired[0], timestamp: now + 999999 },
  ]);
  assert.equal(count, 2);
  assert.deepEqual(cancelled, ["ritmo:task:1"]);
  await reconcileReminders(adapter, []);
  assert.ok(scheduled.has("unrelated"));
  assert.equal(scheduled.size, 1);
});

test("Отказ в разрешении и сбой планирования возвращают ошибку; повтор восстанавливает напоминания", async () => {
  const desired = desiredReminders([task], now);
  let allowed = false,
    fail = false;
  const scheduled: Reminder[] = [];
  const adapter: ReminderAdapter = {
    list: async () => scheduled,
    permitted: async () => allowed,
    cancel: async () => {},
    schedule: async (reminder) => {
      if (fail) throw new Error("Сбой");
      scheduled.push(reminder);
    },
  };
  await assert.rejects(reconcileReminders(adapter, desired), /запрещены/);
  assert.equal(scheduled.length, 0);
  allowed = true;
  fail = true;
  await assert.rejects(reconcileReminders(adapter, desired), /Сбой/);
  fail = false;
  await reconcileReminders(adapter, desired);
  assert.equal(scheduled.length, 1);
});

test("Миграция 9 сохраняет задачи, напоминания выключены; тема и время сохраняются при чтении", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 8))
      native.exec(migration.sql);
    native.exec(
      "PRAGMA user_version = 8; INSERT INTO tasks (title, created_at, updated_at) VALUES ('Старая', '2026-11-29', '2026-11-29');",
    );
    await applyMigrations(adapter);
    const tasks = new TaskRepository(adapter),
      settings = new SettingsRepository(adapter);
    assert.equal((await tasks.list())[0].reminderTime, null);
    assert.equal(await settings.theme(), "system");
    await settings.saveTheme("dark");
    assert.equal(await new SettingsRepository(adapter).theme(), "dark");
    await tasks.update(1, {
      title: task.title,
      description: "",
      scheduledDate: task.scheduledDate,
      reminderTime: task.reminderTime,
    });
    assert.equal(
      (await new TaskRepository(adapter).list())[0].reminderTime,
      "18:30",
    );
    await tasks.update(1, {
      title: task.title,
      description: "",
      scheduledDate: null,
    });
    assert.equal((await tasks.list())[0].reminderTime, null);
    await assert.rejects(
      tasks.create({
        title: "Ошибка",
        description: "",
        scheduledDate: null,
        reminderTime: "18:00",
      }),
      /дату/,
    );
  } finally {
    native.close();
  }
});

test("Запрос разрешения передаёт объект Android в нативный модуль, без повторного запроса при уже выданном разрешении", async () => {
  let granted = false,
    requests = 0;
  const adapter = {
    createChannel: async () => {},
    get: async () => ({ granted, canAskAgain: true }),
    request: async (options: { android?: object }) => {
      if (options.android === undefined)
        throw new Error(
          "Call to function requestPermissionsAsync rejected: undefined",
        );
      requests++;
      granted = true;
      return { granted, canAskAgain: true };
    },
  };
  await ensureReminderPermission(adapter);
  await ensureReminderPermission(adapter);
  assert.equal(requests, 1);
  await assert.rejects(
    ensureReminderPermission({
      ...adapter,
      get: async () => ({ granted: false, canAskAgain: false }),
    }),
    /настройках Android/,
  );
  assert.equal(requests, 1);
});

test("Настройки напоминаний открывают телефон при выданном разрешении или запрете повторного запроса", async () => {
  for (const current of [
    { granted: true, canAskAgain: true },
    { granted: true, canAskAgain: false },
    { granted: false, canAskAgain: false },
  ]) {
    let opened = 0;
    const result = await manageReminderPermission(
      {
        get: async () => current,
        createChannel: async () => assert.fail("Лишнее создание канала"),
        request: async () => assert.fail("Лишний запрос разрешения"),
      },
      async () => {
        opened++;
      },
    );
    assert.equal(opened, 1);
    assert.deepEqual(result, current);
  }
});

test("Настройки запрашивают доступ один раз и учитывают ответ без перехода после отказа", async () => {
  for (const granted of [true, false]) {
    const calls: string[] = [];
    const result = await manageReminderPermission(
      {
        get: async () => ({ granted: false, canAskAgain: true }),
        createChannel: async () => {
          calls.push("channel");
        },
        request: async (options) => {
          calls.push("request");
          assert.deepEqual(options.android, {});
          return { granted, canAskAgain: false };
        },
      },
      async () => assert.fail("Лишний переход в настройки"),
    );
    assert.deepEqual(calls, ["channel", "request"]);
    assert.equal(result.granted, granted);
  }
});
