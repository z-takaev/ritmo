import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations, migrations } from "../src/database/migrations";
import { TaskRepository } from "../src/tasks/repository";
import { GoalRepository } from "../src/goals/repository";
import { NotificationRepository } from "../src/notifications/repository";
import { BackupRepository } from "../src/backup/repository";
import { openTestDatabase } from "./sqlite";
const input = { title: "Книга", description: "", scheduledDate: null };
async function setup() {
  const db = openTestDatabase();
  await applyMigrations(db.adapter);
  return {
    ...db,
    tasks: new TaskRepository(db.adapter),
    notifications: new NotificationRepository(db.adapter),
    backup: new BackupRepository(db.adapter),
  };
}
test("Уведомления атомарны, повторные отметки не дублируются, отмена сохраняется", async () => {
  const db = await setup();
  try {
    await db.tasks.create(input);
    assert.equal((await db.notifications.list()).length, 0);
    await db.tasks.setCompleted(1, true);
    await db.tasks.setCompleted(1, true);
    let items = await db.notifications.list();
    assert.equal(items.length, 1);
    assert.equal(items[0].title, "Задача выполнена");
    await db.notifications.markRead([items[0].event_key]);
    assert.ok((await db.notifications.list())[0].read_at);
    await db.tasks.setCompleted(1, false);
    await db.tasks.setCompleted(1, false);
    assert.equal((await db.notifications.list()).length, 2);
    db.native.exec(
      "CREATE TRIGGER reject_notification BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT, 'fail'); END;",
    );
    await assert.rejects(db.tasks.setCompleted(1, true));
    assert.equal((await db.tasks.list())[0].completedAt, null);
    assert.equal((await db.notifications.list()).length, 2);
  } finally {
    db.native.close();
  }
});
test("Удаление и очистка не возвращают события при синхронизации, копия сохраняет просмотр и удаление", async () => {
  const db = await setup(),
    target = await setup();
  try {
    const event = {
      key: "reminder:1",
      title: "Напоминание",
      message: "Книга",
      type: "task" as const,
      id: 1,
      at: new Date().toISOString(),
    };
    await db.notifications.add([event]);
    await db.notifications.markRead([event.key]);
    await target.backup.restore(await db.backup.exportData());
    assert.ok((await target.notifications.list())[0].read_at);
    await db.notifications.remove(event.key);
    await db.notifications.add([event]);
    assert.equal((await db.notifications.list()).length, 0);
    await db.notifications.add([{ ...event, key: "second" }]);
    await db.notifications.remove();
    await target.backup.restore(await db.backup.exportData());
    await target.notifications.add([event]);
    assert.equal((await target.notifications.list()).length, 0);
  } finally {
    db.native.close();
    target.native.close();
  }
});
test("Покупка, возврат, выполнение и отмена цели создают по одному событию; неудачная покупка не создаёт событие", async () => {
  const db = await setup();
  const goals = new GoalRepository(db.adapter);
  try {
    await goals.create({
      title: "Награда",
      type: "wish",
      price: 10,
      target: 1,
      progress: 0,
      reward: "",
      condition: "",
    });
    await assert.rejects(goals.purchase(1, 10, "purchase"));
    assert.equal((await db.notifications.list()).length, 0);
    await db.tasks.create({ ...input, rewardOverride: 100 });
    await db.tasks.setCompleted(1, true);
    await goals.purchase(1, 10, "purchase");
    await goals.purchase(1, 10, "purchase");
    const purchase = (await goals.list())[0].purchaseOperationId!;
    await goals.cancelPurchase(1, purchase);
    await goals.cancelPurchase(1, purchase);
    await goals.create({
      title: "Цель",
      type: "reward",
      price: 0,
      target: 1,
      progress: 0,
      reward: "Отдых",
      condition: "",
    });
    await goals.setProgress(2, 1);
    await goals.setProgress(2, 1);
    await goals.setProgress(2, 0);
    const items = await db.notifications.list();
    assert.equal(items.length, 5);
    const data = await db.backup.exportData();
    await db.backup.restore(data);
    assert.deepEqual(await db.backup.exportData(), data);
  } finally {
    db.native.close();
  }
});
test("Миграция 15→16 сохраняет данные и не создаёт уведомления о старых операциях", async () => {
  const db = openTestDatabase();
  try {
    for (const migration of migrations.filter((item) => item.version <= 15))
      db.native.exec(migration.sql);
    db.native.exec("PRAGMA user_version = 15");
    const tasks = new TaskRepository(db.adapter);
    await tasks.create(input);
    await tasks.setCompleted(1, true);
    await applyMigrations(db.adapter);
    await applyMigrations(db.adapter);
    assert.ok((await tasks.list())[0].completedAt);
    assert.equal(
      (await new NotificationRepository(db.adapter).list()).length,
      0,
    );
  } finally {
    db.native.close();
  }
});

test("Напоминания и просрочки сверяются по времени, серии — по дням, повторная синхронизация не дублирует события", async () => {
  const { dueNotificationEvents } = await import("../src/notifications/events");
  const db = await setup();
  try {
    await db.tasks.create({
      ...input,
      scheduledDate: "2026-12-09",
      reminderTime: "10:00",
    });
    const tasks = await db.tasks.list();
    const before = new Date("2026-12-09T09:00:00");
    const after = new Date("2026-12-09T11:00:00");
    const started = before.toISOString();
    assert.equal(dueNotificationEvents(tasks, [], started, before).length, 0);
    const events = dueNotificationEvents(tasks, [], started, after);
    assert.equal(events.length, 1);
    assert.equal(events[0].title, "Напоминание о задаче");
    await db.notifications.add(events);
    await db.notifications.add(events);
    assert.equal((await db.notifications.list()).length, 1);
    assert.equal(
      dueNotificationEvents(tasks, [], after.toISOString(), after).length,
      0,
    );
    assert.equal(
      dueNotificationEvents(
        tasks.map((task) => ({ ...task, completedAt: after.toISOString() })),
        [],
        started,
        after,
      ).length,
      0,
    );
    const overdue = dueNotificationEvents(
      tasks,
      [],
      started,
      new Date("2026-12-10T09:00:00"),
    );
    assert.equal(
      overdue.filter((item) => item.title === "Задача просрочена").length,
      1,
    );
    const habit = {
      id: 1,
      title: "Чтение",
      difficulty: "low" as const,
      rewardOverride: null,
      createdDate: "2026-12-07",
      schedules: [
        { effectiveFrom: "2026-12-07", weekdays: [0, 1, 2, 3, 4, 5, 6] },
      ],
      marks: ["2026-12-07", "2026-12-08", "2026-12-09"].map((date) => ({
        date,
        completed: true,
        count: 5,
      })),
    };
    assert.equal(
      dueNotificationEvents([], [habit], started, after)[0].title,
      "Серия привычки: 3 дн.",
    );
    assert.equal(
      dueNotificationEvents(
        [],
        [{ ...habit, marks: habit.marks.slice(1) }],
        started,
        after,
      ).length,
      0,
    );
  } finally {
    db.native.close();
  }
});

test("Копия схемы 15 импортируется без ленты; последующие события сохраняются", async () => {
  const { createHash } = await import("node:crypto");
  const { decodeBackup } = await import("../src/backup/model");
  const source = openTestDatabase(),
    target = await setup();
  try {
    for (const migration of migrations.filter((item) => item.version <= 15))
      source.native.exec(migration.sql);
    source.native.exec("PRAGMA user_version = 15");
    const tasks = new TaskRepository(source.adapter);
    await tasks.create(input);
    const data = JSON.parse(
      JSON.stringify(await new BackupRepository(source.adapter).exportData()),
    );
    delete data.notifications;
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: 15,
      createdAt: new Date().toISOString(),
      data,
    };
    const hash = async (text: string) =>
      createHash("sha256").update(text).digest("hex");
    const decoded = await decodeBackup(
      JSON.stringify({
        payload,
        checksum: await hash(JSON.stringify(payload)),
      }),
      hash,
    );
    await target.backup.restore(decoded.data);
    assert.equal((await target.notifications.list()).length, 0);
    await target.tasks.setCompleted(1, true);
    assert.equal((await target.notifications.list()).length, 1);
  } finally {
    source.native.close();
    target.native.close();
  }
});
