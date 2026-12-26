import assert from "node:assert/strict";
import { test } from "node:test";
import { BackupRepository } from "../src/backup/repository";
import { applyMigrations } from "../src/database/migrations";
import {
  completedDay,
  isNewYearDate,
  newYearSeason,
  newYearPreference,
} from "../src/newYear/model";
import { validateBackupData } from "../src/backup/model";
import { SettingsRepository } from "../src/settings/repository";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

test("Золотая звезда отмечает только 31 декабря и 1 января каждого года", () => {
  const dates = [
    "2026-01-01",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-12-31",
  ];
  assert.deepEqual(dates.filter(isNewYearDate), [
    "2026-01-01",
    "2026-12-31",
    "2027-01-01",
    "2027-12-31",
  ]);
});

test("Сезон повторяется ежегодно с 15 декабря до конца 10 января по местной дате", () => {
  for (const year of [2026, 2027, 2028, 2035]) {
    assert.equal(newYearSeason(`${year}-12-14`), null);
    assert.equal(newYearSeason(`${year}-12-15`), year + 1);
    assert.equal(newYearSeason(`${year}-12-25`), year + 1);
    assert.equal(newYearSeason(`${year}-12-31`), year + 1);
    assert.equal(newYearSeason(`${year + 1}-01-01`), year + 1);
    assert.equal(newYearSeason(`${year + 1}-01-10`), year + 1);
    assert.equal(newYearSeason(`${year + 1}-01-11`), null);
    assert.equal(newYearSeason(`${year + 1}-06-01`), null);
  }
});

test("Настройка оформления сохраняется при перезапуске и восстановлении копии", async () => {
  const { adapter, native } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const settings = new SettingsRepository(adapter);
    const backup = new BackupRepository(adapter);
    assert.equal(await settings.newYearEnabled(2027), true);
    await settings.saveNewYear(2027, false);
    assert.equal(
      await new SettingsRepository(adapter).newYearEnabled(2027),
      false,
    );
    assert.equal(await settings.newYearEnabled(2028), true);
    const data = await backup.exportData();
    await settings.saveNewYear(2027, true);
    assert.equal(await settings.newYearEnabled(2027), true);
    await backup.restore(data);
    assert.equal(await settings.newYearEnabled(2027), false);
    assert.equal(await settings.newYearEnabled(2028), true);
    assert.equal(newYearPreference(2027), "new_year_2027");
    const preference = data.app_metadata.find(
      (row) => row.key === newYearPreference(2027),
    );
    assert.ok(preference);
    preference.value = "invalid";
    assert.throws(() => validateBackupData(data));
  } finally {
    native.close();
  }
});

test("Конфетти только при новой отметке последней задачи конкретного дня", async () => {
  const { adapter, native } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    const day = "2026-12-29";
    for (const scheduledDate of [day, day, "2026-12-30", null]) {
      await repository.create({
        title: "Задача",
        description: "",
        scheduledDate,
      });
    }
    const [first, last, , undated] = await repository.list();
    const mark = async (id: number, done: boolean) => {
      const changed = await repository.setCompleted(id, done);
      if (!changed || !done) return false;
      const timestamp = await repository.completionTimestamp(id);
      assert.ok(timestamp);
      return completedDay(await repository.list(), id, timestamp);
    };
    assert.equal(await mark(undated.id, true), false);
    assert.equal(await mark(first.id, true), false);
    assert.equal(await mark(last.id, true), true);
    assert.equal(await mark(last.id, true), false);
    assert.equal(completedDay(await repository.list(), last.id, "old"), false);
    assert.equal(await mark(last.id, false), false);
    assert.equal(await mark(last.id, true), true);
  } finally {
    native.close();
  }
});

test("Округление до 100% и отсутствие записи не считаются выполнением", () => {
  const tasks = Array.from({ length: 201 }, (_, id) => ({
    id,
    scheduledDate: "2026-12-22",
    completedAt: id === 200 ? null : "now",
  }));
  assert.equal(completedDay(tasks, 1, "now"), false);
  assert.equal(completedDay([], 1, "now"), false);
});
