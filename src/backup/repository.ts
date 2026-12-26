import { inTransaction } from "../database/transaction";
import { welcomePendingKey } from "../help/welcomeRepository";
import type { TaskConnection, TaskDatabase } from "../tasks/repository";
import {
  addLegacyExperience,
  tableColumns,
  validateBackupData,
  type BackupData,
  type BackupTable,
} from "./model";
const tables = Object.keys(tableColumns) as BackupTable[];
const deletionOrder: BackupTable[] = [
  "goal_purchases",
  "coin_operations",
  "habit_mark_requests",
  "habit_marks",
  "habit_pauses",
  "habit_schedules",
  "goals",
  "habits",
  "tasks",
  "task_series",
  "projects",
  "coin_rates",
  "app_settings",
  "app_metadata",
  "notifications",
  "sqlite_sequence",
];
async function checkConsistency(connection: TaskConnection): Promise<void> {
  if ((await connection.getAllAsync("PRAGMA foreign_key_check")).length)
    throw new Error("Нарушены связи данных резервной копии.");
  const integrity = await connection.getAllAsync<{ integrity_check: string }>(
    "PRAGMA integrity_check",
  );
  if (integrity.some((row) => row.integrity_check !== "ok"))
    throw new Error("Нарушена целостность базы.");
  const broken =
    await connection.getAllAsync(`SELECT id FROM habits WHERE NOT EXISTS (SELECT 1 FROM habit_schedules WHERE habit_id = habits.id)
    UNION ALL SELECT id FROM goals WHERE (purchased_at IS NOT NULL) != EXISTS (SELECT 1 FROM goal_purchases p WHERE p.goal_id = goals.id AND NOT EXISTS (SELECT 1 FROM coin_operations r WHERE r.reverses_id = p.operation_id))
    UNION ALL SELECT g.id FROM goals g WHERE g.repeatable = 0 AND (SELECT COUNT(*) FROM goal_purchases p WHERE p.goal_id = g.id AND NOT EXISTS (SELECT 1 FROM coin_operations r WHERE r.reverses_id = p.operation_id)) > 1
    UNION ALL SELECT p.goal_id FROM goal_purchases p JOIN goals g ON g.id = p.goal_id JOIN coin_operations c ON c.id = p.operation_id
      WHERE g.type != 'wish' OR c.kind != 'spend' OR c.source_id IS NOT g.id OR (c.operation_key != 'spend:goal:' || g.id AND substr(c.operation_key, 1, length('spend:goal:' || g.id || ':')) != 'spend:goal:' || g.id || ':')
    UNION ALL SELECT c.id FROM coin_operations c JOIN coin_operations original ON original.id = c.reverses_id
      WHERE NOT ((c.kind = 'reversal' AND original.kind = 'earn') OR (c.kind = 'refund' AND original.kind = 'spend')) OR c.amount != -original.amount OR c.source_key != original.source_key OR c.source_type != original.source_type OR c.source_id IS NOT original.source_id OR c.source_date IS NOT original.source_date OR c.label != original.label OR c.cycle != original.cycle OR (c.kind = 'refund' AND NOT EXISTS (SELECT 1 FROM goal_purchases p WHERE p.operation_id = original.id AND p.goal_id = original.source_id))
    UNION ALL SELECT MIN(c.id) FROM coin_operations c WHERE c.kind = 'earn' AND NOT EXISTS (SELECT 1 FROM coin_operations r WHERE r.reverses_id = c.id)
      GROUP BY c.source_key HAVING COUNT(*) > MAX(1, COALESCE((SELECT m.count FROM habit_marks m WHERE c.source_type = 'habit' AND m.habit_id = c.source_id AND m.date = c.source_date), 0))`);
  if (
    (
      await connection.getAllAsync(
        "SELECT name FROM sqlite_master WHERE name='habit_pauses'",
      )
    ).length &&
    (
      await connection.getAllAsync(`SELECT 1 FROM habit_marks m JOIN habit_pauses p ON p.habit_id=m.habit_id
      WHERE m.completed=1 AND m.date>=p.start_date AND (p.end_date IS NULL OR m.date<p.end_date) LIMIT 1`)
    ).length
  )
    throw new Error("В период паузы есть выполнения.");
  if (broken.length)
    throw new Error("Противоречивые данные привычек, покупок или журнала.");
  const amounts = await connection.getAllAsync<{ amount: number }>(
    "SELECT amount FROM coin_operations ORDER BY id",
  );
  let balance = 0;
  for (const row of amounts) {
    balance += row.amount;
    if (!Number.isSafeInteger(balance))
      throw new Error("Баланс превышает допустимый диапазон.");
  }
}
// Первый запуск привязан к установке. Два устаревших ключа встречаются в старых копиях.
const excludedMetadata = new Set([
  welcomePendingKey,
  "onboarding_v1",
  "section_tours_v1",
]);

export class BackupRepository {
  constructor(private readonly database: TaskDatabase) {}
  exportData(): Promise<BackupData> {
    return inTransaction(this.database, async (connection) => {
      const data = {} as BackupData;
      const hasProjects =
        (
          await connection.getAllAsync(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'projects'",
          )
        ).length > 0;
      const hasNotifications =
        (
          await connection.getAllAsync(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'notifications'",
          )
        ).length > 0;
      const taskColumns = await connection.getAllAsync<{ name: string }>(
        "PRAGMA table_info(tasks)",
      );
      const hasMatrix = taskColumns.some(
        (column) => column.name === "matrix_quadrant",
      );
      const hasExperience = taskColumns.some(
        (column) => column.name === "completion_xp",
      );
      const hasSeries = taskColumns.some(
        (column) => column.name === "series_id",
      );
      for (const table of tables) {
        if (
          table === "habit_pauses" &&
          !(
            await connection.getAllAsync(
              "SELECT name FROM sqlite_master WHERE type='table' AND name='habit_pauses'",
            )
          ).length
        ) {
          data.habit_pauses = [];
          continue;
        }
        if (table === "task_series" && !hasSeries) {
          data.task_series = [];
          continue;
        }
        if (table === "notifications" && !hasNotifications) {
          data.notifications = [];
          continue;
        }
        if (table === "projects" && !hasProjects) {
          data.projects = [];
          continue;
        }
        const columns = tableColumns[table].map((column) =>
          !hasExperience && (column === "completion_xp" || column === "mark_xp")
            ? `NULL AS ${column}`
            : table === "tasks" &&
                !hasSeries &&
                (column === "series_id" || column === "occurrence_date")
              ? `NULL AS ${column}`
              : table === "tasks" && column === "matrix_quadrant" && !hasMatrix
                ? "NULL AS matrix_quadrant"
                : table === "tasks" && column === "project_id" && !hasProjects
                  ? "NULL AS project_id"
                  : column,
        );
        data[table] = await connection.getAllAsync(
          `SELECT ${columns.join(", ")} FROM ${table} ORDER BY ${table === "sqlite_sequence" ? "name" : tableColumns[table][0]}`,
        );
      }
      data.app_metadata = data.app_metadata.filter(
        (row) => !excludedMetadata.has(String(row.key)),
      );
      if (!hasExperience) addLegacyExperience(data);
      validateBackupData(data);
      await checkConsistency(connection);
      return data;
    });
  }
  async clear(): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      await connection.runAsync("PRAGMA defer_foreign_keys = ON");
      for (const table of deletionOrder)
        await connection.runAsync(`DELETE FROM ${table}`);
      await connection.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?)",
        "created_at",
        new Date().toISOString(),
      );
      await connection.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, '1')",
        welcomePendingKey,
      );
      await connection.runAsync(
        "INSERT INTO app_settings VALUES (1, 'system')",
      );
      await connection.runAsync(
        "INSERT INTO coin_rates VALUES ('low', 5), ('medium', 10), ('high', 20)",
      );
      await checkConsistency(connection);
    });
  }
  async restore(data: BackupData): Promise<void> {
    validateBackupData(data);
    await inTransaction(this.database, async (connection) => {
      await connection.runAsync("PRAGMA defer_foreign_keys = ON");
      for (const table of deletionOrder)
        await connection.runAsync(`DELETE FROM ${table}`);
      for (const table of tables) {
        if (table === "notifications")
          await connection.runAsync("DELETE FROM notifications");
        if (table === "sqlite_sequence")
          await connection.runAsync("DELETE FROM sqlite_sequence");
        const columns = tableColumns[table];
        // Идентификаторы SQL берутся только из собственного списка; значения параметризованы.
        for (const row of data[table]) {
          if (table === "app_metadata" && excludedMetadata.has(String(row.key)))
            continue;
          await connection.runAsync(
            `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
            ...columns.map((column) => row[column]),
          );
        }
      }
      await checkConsistency(connection);
    });
  }
}
