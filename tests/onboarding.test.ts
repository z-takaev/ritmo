import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { BackupRepository } from "../src/backup/repository";
import { decodeBackup, encodeBackup } from "../src/backup/model";
import { createHash } from "node:crypto";
import {
  onboardingMetadataKey,
  validateOnboardingState,
} from "../src/onboarding/model";
import { OnboardingRepository } from "../src/onboarding/repository";
import { openTestDatabase } from "./sqlite";

const hash = async (value: string) =>
  createHash("sha256").update(value).digest("hex");

test("знакомство: новая установка, завершение/пропуск, повторный запуск и независимые подсказки", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
    await repository.initialize(true);
    assert.deepEqual(await repository.load(), {
      status: "new",
      dismissedHints: [],
    });
    await repository.dismissHint("Habits");
    await repository.dismissHint("Habits");
    await repository.finish();
    await repository.finish();
    await repository.initialize(true);
    const reopened = new OnboardingRepository(database.adapter);
    assert.deepEqual(await reopened.load(), {
      status: "done",
      dismissedHints: ["Habits"],
    });
    await reopened.dismissHint("Calendar");
    assert.deepEqual(await reopened.load(), {
      status: "done",
      dismissedHints: ["Habits", "Calendar"],
    });
    for (const table of [
      "tasks",
      "habits",
      "goals",
      "coin_operations",
      "notifications",
    ])
      assert.equal(
        database.native.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n,
        0,
      );
  } finally {
    database.native.close();
  }
});

test("знакомство: существующая пустая база получает только предложение, инициализация не перезаписывает выбор", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
    await repository.initialize(false);
    assert.equal((await repository.load()).status, "offer");
    await repository.finish();
    await repository.initialize(false);
    assert.equal((await repository.load()).status, "done");
  } finally {
    database.native.close();
  }
});

test("знакомство: копия переносит завершение и подсказки, старая копия предлагает обучение, явный сброс возвращает первый запуск", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    await repository.initialize(true);
    await repository.finish();
    await repository.dismissHint("Goals");
    const data = (
      await decodeBackup(
        await encodeBackup(await backup.exportData(), hash),
        hash,
      )
    ).data;
    await backup.clear();
    assert.deepEqual(await repository.load(), {
      status: "new",
      dismissedHints: [],
    });
    await backup.restore(data);
    assert.deepEqual(await repository.load(), {
      status: "done",
      dismissedHints: ["Goals"],
    });
    data.app_metadata = data.app_metadata.filter(
      (row) => row.key !== onboardingMetadataKey,
    );
    await backup.restore(data);
    assert.deepEqual(await repository.load(), {
      status: "offer",
      dismissedHints: [],
    });
    await repository.initialize(false);
    assert.equal((await repository.load()).status, "offer");
  } finally {
    database.native.close();
  }
});

test("знакомство: повреждённое состояние и копия отклоняются до изменения базы", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    await repository.initialize(true);
    const data = await backup.exportData();
    for (const value of [
      null,
      [],
      {},
      { status: true, dismissedHints: [] },
      { status: "done", dismissedHints: ["Search"] },
      { status: "new", dismissedHints: ["Habits", "Habits"] },
    ]) {
      assert.throws(() => validateOnboardingState(value));
      const damaged = structuredClone(data);
      damaged.app_metadata.find(
        (row) => row.key === onboardingMetadataKey,
      )!.value = JSON.stringify(value);
      await assert.rejects(backup.restore(damaged));
    }
    assert.deepEqual(await repository.load(), {
      status: "new",
      dismissedHints: [],
    });
  } finally {
    database.native.close();
  }
});

test("знакомство: ошибка записи не завершает обучение, повторное сохранение работает", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
    await repository.initialize(true);
    database.native
      .exec(`CREATE TRIGGER reject_onboarding BEFORE UPDATE ON app_metadata
      WHEN OLD.key = '${onboardingMetadataKey}' BEGIN SELECT RAISE(ABORT, 'write failed'); END;`);
    await assert.rejects(repository.finish());
    await assert.rejects(repository.dismissHint("Profile"));
    assert.deepEqual(await repository.load(), {
      status: "new",
      dismissedHints: [],
    });
    database.native.exec("DROP TRIGGER reject_onboarding");
    await repository.finish();
    assert.equal((await repository.load()).status, "done");
  } finally {
    database.native.close();
  }
});

test("подсказки разделов: независимы от основного тура, закрытие идемпотентно, копии и сброс совместимы", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
    const backup = new BackupRepository(database.adapter);
    await repository.initialize(false);
    assert.deepEqual(await repository.seenSections(), []);
    await repository.finishSection("Calendar");
    await repository.finishSection("Calendar");
    await repository.finishSection("AllTasks");
    assert.deepEqual(await repository.seenSections(), ["Calendar", "AllTasks"]);
    assert.equal((await repository.load()).status, "offer");
    const data = (
      await decodeBackup(
        await encodeBackup(await backup.exportData(), hash),
        hash,
      )
    ).data;
    await backup.clear();
    assert.deepEqual(await repository.seenSections(), []);
    await backup.restore(data);
    assert.deepEqual(
      await new OnboardingRepository(database.adapter).seenSections(),
      ["Calendar", "AllTasks"],
    );
    const damaged = structuredClone(data);
    damaged.app_metadata.find((row) => row.key === "section_tours_v1")!.value =
      '["Calendar","Calendar"]';
    await assert.rejects(backup.restore(damaged));
    assert.deepEqual(await repository.seenSections(), ["Calendar", "AllTasks"]);
    data.app_metadata = data.app_metadata.filter(
      (row) => row.key !== "section_tours_v1",
    );
    await backup.restore(data);
    assert.deepEqual(await repository.seenSections(), []);
  } finally {
    database.native.close();
  }
});

test("подсказки разделов: ошибка сохранения допускает повтор, чужие разделы не помечаются", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
    database.native.exec(
      "CREATE TRIGGER reject_section_tour BEFORE INSERT ON app_metadata WHEN NEW.key = 'section_tours_v1' BEGIN SELECT RAISE(ABORT, 'write failed'); END;",
    );
    await assert.rejects(repository.finishSection("Profile"));
    assert.deepEqual(await repository.seenSections(), []);
    database.native.exec("DROP TRIGGER reject_section_tour");
    await repository.finishSection("Profile");
    assert.deepEqual(await repository.seenSections(), ["Profile"]);
  } finally {
    database.native.close();
  }
});

test("приветствие сохраняется до выхода, не переносится копией и возвращается после сброса", async () => {
  const database = openTestDatabase();
  try {
    await applyMigrations(database.adapter);
    const repository = new OnboardingRepository(database.adapter);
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
    assert.equal((await repository.load()).status, "new");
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
    const repository = new OnboardingRepository(database.adapter);
    database.native.prepare("INSERT INTO app_metadata VALUES (?, ?)").run(onboardingMetadataKey, JSON.stringify({ status:"new", dismissedHints:[] }));
    await repository.initialize(false);
    assert.equal(await repository.welcomePending(),false);
  } finally {
    database.native.close();
  }
});
