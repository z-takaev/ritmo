import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { BackupRepository } from "../src/backup/repository";
import {
  calendarMenuMetadataKey,
  defaultBottomTabs,
} from "../src/navigation/items";
import { SettingsRepository } from "../src/settings/repository";
import {
  calendarTaskCount,
  calendarTasksByDate,
  shiftCalendarMonth,
} from "../src/tasks/calendar";
import { monthDates } from "../src/tasks/dates";
import type { Task } from "../src/tasks/model";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";
import { taskCalendarLayout } from "../src/components/taskCalendarLayout";
import { readableTextColor } from "../src/theme/contrast";

test("месячная сетка: строки задач помещаются при 4–6 неделях, разной высоте и крупном шрифте", () => {
  for (const height of [0, 360, 640, 800]) {
    for (const weeks of [4, 5, 6]) {
      for (const fontScale of [1, 1.5, 2]) {
        const layout = taskCalendarLayout(
          height,
          fontScale > 1.3 ? 100 : 52,
          26,
          weeks,
          fontScale,
        );
        assert.ok(layout.rowHeight >= 80);
        assert.ok(
          28 + layout.taskLimit * (14 * fontScale + 1) <= layout.rowHeight,
        );
        assert.ok(
          28 +
            layout.overflowTaskLimit * (14 * fontScale + 1) +
            14 * fontScale <=
            layout.rowHeight,
        );
        assert.ok(layout.overflowTaskLimit <= layout.taskLimit);
      }
    }
  }
  const normal = taskCalendarLayout(640, 52, 26, 5, 1);
  assert.ok(normal.taskLimit >= 5);
  assert.ok(normal.overflowTaskLimit >= 4);
  assert.ok(normal.rowHeight * 5 + 12 + 52 + 26 + 8 <= 640);
});

test("подписи календаря читаются на светлых, тёмных и пользовательских цветах", () => {
  assert.equal(readableTextColor("#FFFFFF"), "#000000");
  assert.equal(readableTextColor("#000000"), "#FFFFFF");
  assert.equal(readableTextColor("#315EB4"), "#FFFFFF");
  assert.equal(readableTextColor("#7FA7FF"), "#000000");
  assert.equal(readableTextColor("#FFFF00"), "#000000");
  assert.equal(readableTextColor("#777777"), "#000000");
});

test("календарь: переходы месяца, короткий февраль, високосный год и границы года", () => {
  for (const [value, direction, expected] of [
    ["2026-01-31", 1, "2026-02-28"],
    ["2028-01-31", 1, "2028-02-29"],
    ["2026-03-31", -1, "2026-02-28"],
    ["2026-12-09", 1, "2027-01-09"],
    ["2026-01-09", -1, "2025-12-09"],
    ["2026-08-31", 1, "2026-09-30"],
  ] as const)
    assert.equal(shiftCalendarMonth(value, direction), expected);
  const december = monthDates("2026-12-09").flat();
  assert.equal(december[0], "2026-11-30");
  assert.equal(december.at(-1), "2027-01-03");
  assert.equal(december[9], "2026-12-09");
  assert.equal(new Set(december).size, december.length);
});

test("календарь: группировка по дате, активные перед выполненными, исходный порядок не меняется", () => {
  const task = (id: number, patch: Partial<Task> = {}): Task => ({
    id,
    title: `Задача ${id}`,
    description: "",
    scheduledDate: "2026-12-09",
    difficulty: "medium",
    completedAt: null,
    sortOrder: id,
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
    ...patch,
  });
  const tasks = [
    task(1, { completedAt: "2026-12-09T10:00:00Z" }),
    task(4),
    task(2, { reminderTime: "23:00" }),
    task(3, { scheduledDate: null }),
    task(5, { scheduledDate: "2027-01-01" }),
  ];
  const original = structuredClone(tasks);
  const days = calendarTasksByDate(tasks);
  assert.deepEqual(
    days.get("2026-12-09")?.map((item) => item.id),
    [2, 4, 1],
  );
  assert.deepEqual(
    days.get("2027-01-01")?.map((item) => item.id),
    [5],
  );
  assert.equal(days.size, 2);
  assert.deepEqual(tasks, original);
  assert.equal(calendarTasksByDate([]).size, 0);
  assert.deepEqual([0, 1, 2, 5, 11, 14, 21, 22, 111].map(calendarTaskCount), [
    "0 задач",
    "1 задача",
    "2 задачи",
    "5 задач",
    "11 задач",
    "14 задач",
    "21 задача",
    "22 задачи",
    "111 задач",
  ]);
});

test("календарь: общие задачи после переноса, повторной отметки, отмены, удаления и восстановления копии", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new TaskRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    const input = {
      title: "План",
      description: "",
      scheduledDate: "2026-12-09",
      difficulty: "medium" as const,
    };
    await repository.create(input);
    const id = (await repository.list())[0].id;
    const otherScreen = new TaskRepository(database.adapter);
    await otherScreen.setCompleted(id, true);
    await repository.setCompleted(id, true);
    assert.ok(
      calendarTasksByDate(await repository.list()).get(input.scheduledDate)?.[0]
        .completedAt,
    );
    assert.equal(
      database.native
        .prepare(
          "SELECT COUNT(*) AS n FROM coin_operations WHERE kind = 'earn'",
        )
        .get()?.n,
      1,
    );
    await otherScreen.setCompleted(id, false);
    await repository.setCompleted(id, false);
    assert.equal(
      database.native
        .prepare("SELECT SUM(amount) AS balance FROM coin_operations")
        .get()?.balance,
      0,
    );
    await otherScreen.update(id, { ...input, scheduledDate: "2027-01-01" });
    let days = calendarTasksByDate(await repository.list());
    assert.equal(days.has(input.scheduledDate), false);
    assert.equal(days.get("2027-01-01")?.[0].completedAt, null);
    const data = await backup.exportData();
    await repository.delete(id);
    assert.equal(calendarTasksByDate(await repository.list()).size, 0);
    await backup.restore(data);
    days = calendarTasksByDate(await otherScreen.list());
    assert.equal(days.get("2027-01-01")?.[0].id, id);
    assert.equal(
      database.native
        .prepare("SELECT SUM(amount) AS balance FROM coin_operations")
        .get()?.balance,
      0,
    );
  } finally {
    database.native.close();
  }
});

test("календарь: обновление прежнего меню один раз, скрытие, порядок и обе панели в копии", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const settings = new SettingsRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    database.native
      .prepare("INSERT INTO app_metadata VALUES ('side_menu', ?)")
      .run('["Goals","Tasks","AllTasks"]');
    assert.deepEqual(await settings.sideMenu(), [
      "Goals",
      "Tasks",
      "Calendar",
      "AllTasks",
    ]);
    assert.deepEqual(await settings.bottomTabs(), defaultBottomTabs);
    await settings.saveBottomTabs(["Calendar", "Tasks"]);
    await settings.saveSideMenu(["Calendar", "AllTasks"]);
    const data = await backup.exportData();
    await settings.saveSideMenu([]);
    await settings.saveBottomTabs([]);
    await backup.restore(data);
    assert.deepEqual(await settings.sideMenu(), ["Calendar", "AllTasks"]);
    assert.deepEqual(await settings.bottomTabs(), ["Calendar", "Tasks"]);
    await settings.saveSideMenu(["Tasks"]);
    assert.deepEqual(
      await new SettingsRepository(database.adapter).sideMenu(),
      ["Tasks"],
    );
    await settings.saveSideMenu([]);
    assert.deepEqual(await settings.sideMenu(), []);
    const legacy = structuredClone(data);
    legacy.app_metadata = legacy.app_metadata.filter(
      (row) => row.key !== calendarMenuMetadataKey,
    );
    legacy.app_metadata.find((row) => row.key === "side_menu")!.value =
      '["Projects"]';
    await backup.restore(legacy);
    assert.deepEqual(await settings.sideMenu(), ["Projects", "Calendar"]);
  } finally {
    database.native.close();
  }
});
