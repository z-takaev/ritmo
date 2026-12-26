import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { decodeBackup, tableColumns } from "../src/backup/model";
import { BackupRepository } from "../src/backup/repository";
import {
  applyMigrations,
  migrations,
  SCHEMA_VERSION,
} from "../src/database/migrations";
import { openTestDatabase } from "./sqlite";

const hash = async (text: string) =>
  createHash("sha256").update(text).digest("hex");

// Создаём снимки реальных схем SQLite. Состав старых строк определяет сама
// база, поэтому тест не повторяет логику преобразования полей при импорте.
test("Восстановление копий начиная со схемы 9 даёт тот же результат, что и обновление базы", async (t) => {
  const source = openTestDatabase();
  const destination = openTestDatabase();
  t.after(() => {
    source.native.close();
    destination.native.close();
  });
  await applyMigrations(destination.adapter);
  const copies = new Map<number, string>();

  for (const { version, sql } of migrations) {
    source.native.exec(sql);
    if (version < 9) continue;
    if (version === 9) {
      source.native.exec(`
        INSERT INTO tasks (title, difficulty, created_at, updated_at, completed_at)
          VALUES ('План', 'high', '2026-01-01', '2026-01-02', '2026-01-02');
        INSERT INTO habits (title, difficulty, created_date, created_at, updated_at)
          VALUES ('Чтение', 'low', '2026-01-01', '2026-01-01', '2026-01-01');
        INSERT INTO habit_schedules VALUES (1, '2026-01-01', '[4,5]');
        INSERT INTO habit_marks VALUES (1, '2026-01-02', 1, '2026-01-02');
        INSERT INTO goals (type, title, target, price, created_at, updated_at)
          VALUES ('wish', 'Книга', 1, 15, '2026-01-01', '2026-01-01');
        INSERT INTO coin_operations
          (operation_key, source_key, source_type, source_id, cycle, kind, amount, label, created_at)
          VALUES ('task:1:1:earn', 'task:1', 'task', 1, 1, 'earn', 20, 'План', '2026-01-02');
      `);
    }

    const tables = source.native
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all();
    const data = Object.fromEntries(
      Object.keys(tableColumns)
        .filter((name) => tables.some((table) => table.name === name))
        .map((name) => [
          name,
          source.native.prepare(`SELECT * FROM ${name}`).all(),
        ]),
    );
    const payload = {
      app: "ritmo",
      version: 1,
      schemaVersion: version,
      createdAt: "2026-01-03T00:00:00Z",
      data,
    };
    copies.set(
      version,
      JSON.stringify({
        payload,
        checksum: await hash(JSON.stringify(payload)),
      }),
    );
  }

  const expected = await new BackupRepository(source.adapter).exportData();
  const restored = new BackupRepository(destination.adapter);
  for (const [version, text] of copies) {
    const payload = await decodeBackup(text, hash);
    assert.equal(payload.schemaVersion, SCHEMA_VERSION);
    await restored.restore(payload.data);
    assert.deepEqual(
      await restored.exportData(),
      expected,
      `Копия схемы ${version}`,
    );
  }
});
