import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  decodeBackup,
  encodeBackup,
  type BackupData,
} from "../src/backup/model";
import { BackupRepository } from "../src/backup/repository";
import { applyMigrations } from "../src/database/migrations";
import { TaskRepository } from "../src/tasks/repository";
import { HabitRepository } from "../src/habits/repository";
import { GoalRepository } from "../src/goals/repository";
import { CoinRepository } from "../src/coins/repository";
import { SettingsRepository } from "../src/settings/repository";
import { openTestDatabase } from "./sqlite";
const hash = async (text: string) =>
  createHash("sha256").update(text).digest("hex");
const input = {
  title: "Задача",
  description: "Старое описание",
  scheduledDate: "2026-11-29",
  reminderTime: "18:30",
  rewardOverride: 100,
};
async function setup() {
  const db = openTestDatabase();
  await applyMigrations(db.adapter);
  return {
    ...db,
    backup: new BackupRepository(db.adapter),
    tasks: new TaskRepository(db.adapter),
    habits: new HabitRepository(db.adapter),
    goals: new GoalRepository(db.adapter),
    coins: new CoinRepository(db.adapter),
    settings: new SettingsRepository(db.adapter),
  };
}
async function populate(db: Awaited<ReturnType<typeof setup>>) {
  await db.tasks.create(input);
  await db.tasks.create({ ...input, title: "Удалённая" });
  const [task, deleted] = await db.tasks.list();
  await db.tasks.setCompleted(task.id, true);
  await db.tasks.delete(deleted.id);
  await db.habits.create(
    {
      title: "Чтение",
      difficulty: "high",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      rewardOverride: null,
    },
    "2026-11-29",
  );
  const habitId = (await db.habits.list())[0].id;
  await db.habits.setCompleted(habitId, "2026-11-28", true, "2026-11-29");
  await db.habits.setCompleted(habitId, "2026-11-28", false, "2026-11-29");
  await db.goals.create({
    type: "wish",
    title: "Книга",
    condition: "",
    reward: "",
    target: 1,
    progress: 0,
    price: 80,
  });
  const goalId = (await db.goals.list())[0].id;
  await db.goals.purchase(goalId, 80);
  await db.tasks.setCompleted(task.id, false); // Отрицательный баланс допустим.
  await db.settings.saveTheme("dark");
  await db.coins.saveRates({ low: 1, medium: 2, high: 3 });
}

test("Полная копия восстанавливает данные, баланс, отмены, покупки, настройки и счётчики идентификаторов", async () => {
  const source = await setup(),
    destination = await setup();
  try {
    await populate(source);
    const data = await source.backup.exportData();
    const encoded = await encodeBackup(data, hash);
    const decoded = await decodeBackup(encoded, hash);
    await destination.backup.restore(decoded.data);
    assert.deepEqual(await destination.backup.exportData(), data);
    assert.equal(await destination.coins.balance(), -80);
    assert.equal(await destination.settings.theme(), "dark");
    assert.equal((await destination.tasks.list())[0].reminderTime, "18:30");
    await destination.backup.restore(decoded.data);
    assert.deepEqual(await destination.backup.exportData(), data);
    assert.equal(
      await destination.goals.purchase(data.goals[0].id as number, 80),
      false,
    );
    await destination.tasks.create(input);
    const ids = (await destination.tasks.list()).map((task) => task.id);
    assert.deepEqual(ids, [1, 3]); // Удалённый id=2 не используется заново.
    await destination.tasks.setCompleted(1, true);
    assert.equal(await destination.coins.balance(), 20);
  } finally {
    source.native.close();
    destination.native.close();
  }
});

test("Неподдерживаемая версия, повреждённый JSON, контрольная сумма и структура отвергаются", async () => {
  const db = await setup();
  try {
    const encoded = await encodeBackup(await db.backup.exportData(), hash);
    await assert.rejects(decodeBackup("broken", hash), /повреждена/);
    const parsed = JSON.parse(encoded);
    parsed.payload.version++;
    await assert.rejects(decodeBackup(JSON.stringify(parsed), hash), /Версия/);
    parsed.payload.version--;
    parsed.payload.schemaVersion++;
    await assert.rejects(decodeBackup(JSON.stringify(parsed), hash), /Версия/);
    parsed.payload.schemaVersion--;
    parsed.payload.data.app_settings[0].theme = "dark";
    await assert.rejects(decodeBackup(JSON.stringify(parsed), hash), /сумма/);
    parsed.checksum = await hash(JSON.stringify(parsed.payload));
    delete parsed.payload.data.tasks;
    parsed.checksum = await hash(JSON.stringify(parsed.payload));
    await assert.rejects(
      decodeBackup(JSON.stringify(parsed), hash),
      /структуру/,
    );
  } finally {
    db.native.close();
  }
});

test("Плохие связи и противоречивые покупки откатывают замену целиком", async () => {
  const db = await setup();
  try {
    await populate(db);
    const original = await db.backup.exportData();
    for (const change of [
      (data: BackupData) => {
        data.habit_marks[0].habit_id = 999;
      },
      (data: BackupData) => {
        data.coin_operations.find((row) => row.kind === "reversal")!.amount =
          -1;
      },
      (data: BackupData) => {
        data.goal_purchases = [];
      },
      (data: BackupData) => {
        data.coin_operations.find((row) => row.kind === "spend")!.source_id =
          999;
      },
      (data: BackupData) => {
        data.habit_schedules = [];
      },
    ]) {
      const broken = structuredClone(original);
      change(broken);
      await assert.rejects(db.backup.restore(broken));
      assert.deepEqual(await db.backup.exportData(), original);
    }
    db.native.exec(
      "CREATE TRIGGER fail_restore BEFORE INSERT ON tasks BEGIN SELECT RAISE(ABORT, 'Сбой импорта'); END;",
    );
    await assert.rejects(db.backup.restore(original), /Сбой импорта/);
    assert.deepEqual(await db.backup.exportData(), original);
  } finally {
    db.native.close();
  }
});

test("Недопустимые числа, даты, расписания и напоминания отвергаются до записи", async () => {
  const db = await setup();
  try {
    await populate(db);
    const original = await db.backup.exportData();
    for (const change of [
      (data: BackupData) => {
        data.tasks[0].scheduled_date = "2026-02-30";
      },
      (data: BackupData) => {
        data.tasks[0].reminder_time = "25:00";
      },
      (data: BackupData) => {
        data.coin_operations[0].amount = Number.MAX_SAFE_INTEGER + 1;
      },
      (data: BackupData) => {
        data.habit_schedules[0].weekdays = "[8]";
      },
      (data: BackupData) => {
        data.sqlite_sequence[0].seq = -1;
      },
    ]) {
      const broken = structuredClone(original);
      change(broken);
      await assert.rejects(db.backup.restore(broken));
      assert.deepEqual(await db.backup.exportData(), original);
    }
  } finally {
    db.native.close();
  }
});

test("Экспорт сериализуется с изменениями, восстановленная копия допускает новые операции", async () => {
  const db = await setup();
  try {
    await db.tasks.create(input);
    const id = (await db.tasks.list())[0].id;
    const [snapshot] = await Promise.all([
      db.backup.exportData(),
      db.tasks.setCompleted(id, true),
    ]);
    assert.equal(snapshot.tasks[0].completed_at, null);
    assert.equal(snapshot.coin_operations.length, 0);
    await db.backup.restore(snapshot);
    assert.equal(await db.coins.balance(), 0);
    await db.tasks.setCompleted(id, true);
    assert.equal(await db.coins.balance(), 100);
  } finally {
    db.native.close();
  }
});

test("Восстановленные данные и настройки переживают закрытие и открытие файла", async () => {
  const source = await setup();
  const directory = mkdtempSync(path.join(process.cwd(), ".backup-test-"));
  const filename = path.join(directory, "restored.db");
  let destination = openTestDatabase(filename);
  try {
    await populate(source);
    const original = await source.backup.exportData();
    await applyMigrations(destination.adapter);
    await new BackupRepository(destination.adapter).restore(original);
    destination.native.close();
    destination = openTestDatabase(filename);
    await applyMigrations(destination.adapter);
    assert.deepEqual(
      await new BackupRepository(destination.adapter).exportData(),
      original,
    );
    assert.equal(
      await new SettingsRepository(destination.adapter).theme(),
      "dark",
    );
    assert.equal(
      (await new TaskRepository(destination.adapter).list())[0].reminderTime,
      "18:30",
    );
    assert.equal(await new CoinRepository(destination.adapter).balance(), -80);
  } finally {
    source.native.close();
    destination.native.close();
    rmSync(directory, { recursive: true });
  }
});

test("Проверка копии работает при отдельных соединениях эксклюзивных транзакций Expo", async () => {
  const source = await setup();
  const directory = mkdtempSync(path.join(process.cwd(), ".backup-test-"));
  const filename = path.join(directory, "validation.db");
  const staging = openTestDatabase(filename);
  try {
    await populate(source);
    const original = await source.backup.exportData();
    const adapter = {
      ...staging.adapter,
      async withExclusiveTransactionAsync(
        task: (connection: typeof staging.adapter) => Promise<void>,
      ) {
        // Expo создаёт новое соединение для каждой эксклюзивной транзакции.
        const separate = openTestDatabase(filename);
        try {
          await separate.adapter.withExclusiveTransactionAsync((connection) =>
            task({ ...separate.adapter, ...connection }),
          );
        } finally {
          separate.native.close();
        }
      },
    };
    await applyMigrations(adapter);
    await new BackupRepository(adapter).restore(original);
    assert.deepEqual(
      await new BackupRepository(adapter).exportData(),
      original,
    );
    assert.deepEqual(await source.backup.exportData(), original);
  } finally {
    source.native.close();
    staging.native.close();
    rmSync(directory, { recursive: true });
  }
});

test("Полный сброс удаляет все пользовательские данные и возвращает начальные настройки", async () => {
  const db = await setup();
  try {
    await populate(db);
    await db.backup.clear();
    const data = await db.backup.exportData();
    for (const table of [
      "tasks",
      "habits",
      "habit_schedules",
      "habit_marks",
      "goals",
      "goal_purchases",
      "coin_operations",
      "sqlite_sequence",
    ] as const)
      assert.deepEqual(data[table], []);
    assert.equal(await db.coins.balance(), 0);
    assert.deepEqual(await db.coins.rates(), { low: 5, medium: 10, high: 20 });
    assert.equal(await db.settings.theme(), "system");
    await db.tasks.create(input);
    assert.equal((await db.tasks.list())[0].id, 1);
  } finally {
    db.native.close();
  }
});

test("Сбой сброса откатывает удаление данных, покупок и журнала", async () => {
  const db = await setup();
  try {
    await populate(db);
    const original = await db.backup.exportData();
    db.native.exec(
      "CREATE TRIGGER fail_reset BEFORE INSERT ON app_settings BEGIN SELECT RAISE(ABORT, 'Сбой сброса'); END;",
    );
    await assert.rejects(db.backup.clear(), /Сбой сброса/);
    assert.deepEqual(await db.backup.exportData(), original);
  } finally {
    db.native.close();
  }
});
