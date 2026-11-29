import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import {
  applyMigrations,
  SCHEMA_VERSION,
  type MigrationConnection,
  type MigrationDatabase,
} from "../src/database/migrations";

function connect(filename: string): {
  native: DatabaseSync;
  adapter: MigrationDatabase;
} {
  const native = new DatabaseSync(filename);
  const connection: MigrationConnection = {
    async execAsync(sql) {
      native.exec(sql);
    },
    async getFirstAsync<T>(sql: string) {
      return (native.prepare(sql).get() as T | undefined) ?? null;
    },
  };
  return {
    native,
    adapter: {
      ...connection,
      async withExclusiveTransactionAsync(task) {
        native.exec("BEGIN EXCLUSIVE");
        try {
          await task(connection);
          native.exec("COMMIT");
        } catch (error) {
          native.exec("ROLLBACK");
          throw error;
        }
      },
    },
  };
}

test("Первый запуск создаёт схему, повторный запуск сохраняет данные после открытия файла", async () => {
  const directory = mkdtempSync(path.join(process.cwd(), ".migration-test-"));
  const filename = path.join(directory, "ritmo.db");
  let database = connect(filename);
  try {
    await applyMigrations(database.adapter);
    assert.equal(
      database.native.prepare("PRAGMA user_version").get()?.user_version,
      SCHEMA_VERSION,
    );
    assert.equal(
      database.native.prepare("PRAGMA foreign_keys").get()?.foreign_keys,
      1,
    );
    assert.equal(
      database.native.prepare("PRAGMA journal_mode").get()?.journal_mode,
      "wal",
    );
    const createdAt = database.native
      .prepare("SELECT value FROM app_metadata WHERE key = 'created_at'")
      .get()?.value;
    assert.ok(createdAt);
    database.native.exec(
      "INSERT INTO app_metadata VALUES ('example', 'сохранено')",
    );
    database.native.close();
    database = connect(filename);
    await applyMigrations(database.adapter);
    assert.equal(
      database.native
        .prepare("SELECT count(*) AS count FROM app_metadata")
        .get()?.count,
      2,
    );
    assert.equal(
      database.native
        .prepare("SELECT value FROM app_metadata WHERE key = 'created_at'")
        .get()?.value,
      createdAt,
    );
    assert.equal(
      database.native
        .prepare("SELECT value FROM app_metadata WHERE key = 'example'")
        .get()?.value,
      "сохранено",
    );
  } finally {
    database.native.close();
    rmSync(directory, { recursive: true });
  }
});

test("База более новой версии отклоняется без потери данных", async () => {
  const { native, adapter } = connect(":memory:");
  try {
    native.exec(
      `PRAGMA user_version = ${SCHEMA_VERSION + 1}; CREATE TABLE future_data (value TEXT); INSERT INTO future_data VALUES ('важно');`,
    );
    await assert.rejects(applyMigrations(adapter), /более новой версией/);
    assert.equal(
      native.prepare("SELECT value FROM future_data").get()?.value,
      "важно",
    );
    assert.equal(
      native.prepare("PRAGMA user_version").get()?.user_version,
      SCHEMA_VERSION + 1,
    );
  } finally {
    native.close();
  }
});

test("Ошибка миграции откатывает изменения схемы и её версии", async () => {
  const { native, adapter } = connect(":memory:");
  try {
    const failingAdapter: MigrationDatabase = {
      ...adapter,
      withExclusiveTransactionAsync: (task) =>
        adapter.withExclusiveTransactionAsync((transaction) =>
          task({
            ...transaction,
            async execAsync(sql) {
              await transaction.execAsync(sql);
              if (sql.startsWith("PRAGMA user_version ="))
                throw new Error("Сбой записи");
            },
          }),
        ),
    };
    await assert.rejects(applyMigrations(failingAdapter), /Сбой записи/);
    assert.equal(native.prepare("PRAGMA user_version").get()?.user_version, 0);
    assert.equal(
      native
        .prepare("SELECT name FROM sqlite_master WHERE name = 'app_metadata'")
        .get(),
      undefined,
    );
    await applyMigrations(adapter);
    assert.equal(
      native.prepare("PRAGMA user_version").get()?.user_version,
      SCHEMA_VERSION,
    );
  } finally {
    native.close();
  }
});
