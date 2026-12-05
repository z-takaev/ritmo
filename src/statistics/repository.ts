import { inTransaction } from "../database/transaction";
import { readHabits } from "../habits/repository";
import type { TaskDatabase } from "../tasks/repository";
import type { ActivityTask, StatisticsSnapshot } from "./model";

export class StatisticsRepository {
  constructor(private readonly database: TaskDatabase) {}
  load(): Promise<StatisticsSnapshot> {
    return inTransaction(this.database, async (connection) => {
      const columns = await connection.getAllAsync<{ name: string }>(
        "PRAGMA table_info(tasks)",
      );
      const visible = columns.some((column) => column.name === "deleted_at")
        ? " WHERE deleted_at IS NULL"
        : "";
      const tasks = await connection.getAllAsync<ActivityTask>(
        `SELECT id, scheduled_date AS scheduledDate, completed_at AS completedAt FROM tasks${visible}`,
      );
      const habits = await readHabits(connection, undefined, true);
      const operations = await connection.getAllAsync<
        StatisticsSnapshot["operations"][number]
      >(
        "SELECT kind, amount, created_at AS createdAt FROM coin_operations ORDER BY id",
      );
      return { tasks, habits, operations };
    });
  }
}
