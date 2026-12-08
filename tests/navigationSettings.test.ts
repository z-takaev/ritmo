import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { SettingsRepository } from "../src/settings/repository";
import { BackupRepository } from "../src/backup/repository";
import { defaultBottomTabs } from "../src/navigation/items";
import { validateBackupData } from "../src/backup/model";
import { openTestDatabase } from "./sqlite";

test("нижняя панель: значения по умолчанию, сохранение, лимит и доступность всех разделов", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const settings = new SettingsRepository(database.adapter);
    assert.deepEqual(await settings.bottomTabs(), defaultBottomTabs);
    await settings.saveBottomTabs(["Tasks", "AllTasks", "Settings"]);
    assert.deepEqual(
      await new SettingsRepository(database.adapter).bottomTabs(),
      ["Tasks", "AllTasks", "Settings"],
    );
    await assert.rejects(
      settings.saveBottomTabs([
        "Tasks",
        "Habits",
        "Goals",
        "Profile",
        "Settings",
      ]),
    );
    await assert.rejects(settings.saveBottomTabs(["Tasks", "Tasks"]));
    await assert.rejects(settings.saveBottomTabs(["Unknown"] as never));
    assert.deepEqual(await settings.bottomTabs(), [
      "Tasks",
      "AllTasks",
      "Settings",
    ]);
    await settings.saveBottomTabs([]);
    assert.deepEqual(await settings.bottomTabs(), []);
  } finally {
    database.native.close();
  }
});

test("выбор вкладок переносится в копии, старые копии и сброс возвращают стандартный набор", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const settings = new SettingsRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    await settings.saveBottomTabs(["AllTasks", "Settings"]);
    const data = await backup.exportData();
    await settings.saveBottomTabs(["Profile"]);
    await backup.restore(data);
    assert.deepEqual(await settings.bottomTabs(), ["AllTasks", "Settings"]);
    const invalid = structuredClone(data);
    invalid.app_metadata.find((row) => row.key === "bottom_tabs")!.value =
      '["Unknown"]';
    assert.throws(() => validateBackupData(invalid));
    await assert.rejects(backup.restore(invalid));
    assert.deepEqual(await settings.bottomTabs(), ["AllTasks", "Settings"]);
    const legacy = structuredClone(data);
    legacy.app_metadata = legacy.app_metadata.filter(
      (row) => row.key !== "bottom_tabs",
    );
    await backup.restore(legacy);
    assert.deepEqual(await settings.bottomTabs(), defaultBottomTabs);
    await settings.saveBottomTabs(["Settings"]);
    await backup.clear();
    assert.deepEqual(await settings.bottomTabs(), defaultBottomTabs);
  } finally {
    database.native.close();
  }
});

test("режим добавления сохраняется и переносится с копией; неверный режим не заменяет данные", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const settings = new SettingsRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    assert.equal(await settings.addMode(), "standard");
    await settings.saveAddMode("voice");
    assert.equal(
      await new SettingsRepository(database.adapter).addMode(),
      "voice",
    );
    await assert.rejects(settings.saveAddMode("invalid" as never));
    assert.equal(await settings.addMode(), "voice");
    const data = await backup.exportData();
    await settings.saveAddMode("standard");
    await backup.restore(data);
    assert.equal(await settings.addMode(), "voice");
    const invalid = structuredClone(data);
    invalid.app_metadata.find((row) => row.key === "add_mode")!.value =
      '"invalid"';
    await assert.rejects(backup.restore(invalid));
    assert.equal(await settings.addMode(), "voice");
    const legacy = structuredClone(data);
    legacy.app_metadata = legacy.app_metadata.filter(
      (row) => row.key !== "add_mode",
    );
    await backup.restore(legacy);
    assert.equal(await settings.addMode(), "standard");
    await settings.saveAddMode("voice");
    await backup.clear();
    assert.equal(await settings.addMode(), "standard");
  } finally {
    database.native.close();
  }
});

test("боковое меню сохраняет порядок и скрытие; обязательные пункты недоступны для изменения", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const settings = new SettingsRepository(database.adapter);
    const { defaultSideMenu } = await import("../src/navigation/items");
    assert.deepEqual(await settings.sideMenu(), defaultSideMenu);
    await settings.saveSideMenu(["Goals", "AllTasks", "Tasks"]);
    assert.deepEqual(
      await new SettingsRepository(database.adapter).sideMenu(),
      ["Goals", "AllTasks", "Tasks"],
    );
    for (const invalid of [
      ["Settings"],
      ["About"],
      ["Tasks", "Tasks"],
      ["Unknown"],
      null,
    ]) {
      await assert.rejects(settings.saveSideMenu(invalid as never));
    }
    assert.deepEqual(await settings.sideMenu(), ["Goals", "AllTasks", "Tasks"]);
    await settings.saveSideMenu([]);
    assert.deepEqual(await settings.sideMenu(), []);
  } finally {
    database.native.close();
  }
});

test("порядок обеих панелей переносится в копии, ошибочная копия не меняет настройки", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const settings = new SettingsRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    await settings.saveBottomTabs(["Profile", "Tasks", "Goals"]);
    await settings.saveSideMenu(["Habits", "Projects"]);
    const data = await backup.exportData();
    await settings.saveBottomTabs([]);
    await settings.saveSideMenu([]);
    await backup.restore(data);
    assert.deepEqual(await settings.bottomTabs(), [
      "Profile",
      "Tasks",
      "Goals",
    ]);
    assert.deepEqual(await settings.sideMenu(), ["Habits", "Projects"]);
    for (const value of [
      '["Settings"]',
      '["About"]',
      '["Tasks","Tasks"]',
      "null",
      "broken",
    ]) {
      const invalid = structuredClone(data);
      invalid.app_metadata.find((row) => row.key === "side_menu")!.value =
        value;
      await assert.rejects(backup.restore(invalid));
      assert.deepEqual(await settings.sideMenu(), ["Habits", "Projects"]);
    }
    const legacy = structuredClone(data);
    legacy.app_metadata = legacy.app_metadata.filter(
      (row) => row.key !== "side_menu",
    );
    await backup.restore(legacy);
    const { defaultSideMenu } = await import("../src/navigation/items");
    assert.deepEqual(await settings.sideMenu(), defaultSideMenu);
    await settings.saveSideMenu([]);
    await backup.clear();
    assert.deepEqual(await settings.sideMenu(), defaultSideMenu);
  } finally {
    database.native.close();
  }
});
