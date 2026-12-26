import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { BackupRepository } from "../src/backup/repository";
import { WelcomeRepository } from "../src/help/welcomeRepository";
import { openTestDatabase } from "./sqlite";

test("приветствие сохраняется до выхода, не переносится копией и возвращается после сброса", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new WelcomeRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    await repository.initialize(true);
    assert.equal(await repository.welcomePending(), true);
    await repository.initialize(false);
    assert.equal(await repository.welcomePending(), true);
    const data = await backup.exportData();
    await repository.finishWelcome();
    await repository.finishWelcome();
    await repository.initialize(false);
    assert.equal(await repository.welcomePending(), false);
    await backup.clear();
    assert.equal(await repository.welcomePending(), true);
    await backup.restore(data);
    assert.equal(await repository.welcomePending(), false);
  } finally {
    database.native.close();
  }
});

test("обновление со старым непоказанным туром не открывает приветствие", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new WelcomeRepository(database.adapter);
    database.native
      .prepare("INSERT INTO app_metadata VALUES (?, ?)")
      .run(
        "onboarding_v1",
        JSON.stringify({ status: "new", dismissedHints: [] }),
      );
    await repository.initialize(false);
    assert.equal(await repository.welcomePending(), false);
  } finally {
    database.native.close();
  }
});

test("копии исключают устаревшие подсказки и сохраняют остальные метаданные", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const backup = new BackupRepository(database.adapter);
    const legacy = [
      {
        key: "onboarding_v1",
        value: JSON.stringify({ status: "done", dismissedHints: [] }),
      },
      { key: "section_tours_v1", value: JSON.stringify(["Calendar"]) },
    ];
    const original = await backup.exportData();
    for (const row of legacy)
      database.native
        .prepare("INSERT INTO app_metadata VALUES (?, ?)")
        .run(row.key, row.value);
    assert.deepEqual(await backup.exportData(), original);
    await backup.restore({
      ...original,
      app_metadata: [...original.app_metadata, ...legacy],
    });
    assert.equal(
      database.native
        .prepare("SELECT COUNT(*) AS count FROM app_metadata")
        .get()?.count,
      original.app_metadata.length,
    );
    assert.deepEqual(await backup.exportData(), original);
  } finally {
    database.native.close();
  }
});
