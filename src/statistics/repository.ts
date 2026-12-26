import { inTransaction } from "../database/transaction";
import { readHabits } from "../habits/repository";
import type { TaskConnection, TaskDatabase } from "../tasks/repository";
import type { ActivityTask, StatisticsSnapshot } from "./model";

export class StatisticsRepository {
  constructor(private readonly database: TaskDatabase) {}
  load(details = false): Promise<StatisticsSnapshot> {
    return inTransaction(this.database, async (connection) => {
      const columns = await connection.getAllAsync<{ name: string }>(
        "PRAGMA table_info(tasks)",
      );
      const visible = columns.some((column) => column.name === "deleted_at")
        ? " WHERE deleted_at IS NULL"
        : "";
      const tasks = await connection.getAllAsync<ActivityTask>(
        `SELECT id, ${details ? "title, completion_xp AS xp," : ""} scheduled_date AS scheduledDate, completed_at AS completedAt FROM tasks${visible}`,
      );
      const habits = await readHabits(connection, undefined, true);
      const operations = await connection.getAllAsync<
        StatisticsSnapshot["operations"][number]
      >(
        "SELECT kind, amount, created_at AS createdAt FROM coin_operations ORDER BY id",
      );
      if (!columns.some((column) => column.name === "completion_xp"))
        return { tasks, habits, operations };
      const experience = await readTotalExperience(connection);
      if (!details) return { tasks, habits, operations, experience };
      const habitExperience = await connection.getAllAsync<{
        date: string;
        habitId: number;
        xp: number;
      }>(`
        SELECT m.date,m.habit_id AS habitId,SUM(xp.value) AS xp FROM habit_marks m,json_each(m.mark_xp) xp
        WHERE m.completed=1 GROUP BY m.habit_id,m.date`);
      const purchases = await connection.getAllAsync<{ createdAt: string }>(`
        SELECT c.created_at AS createdAt FROM goal_purchases g JOIN coin_operations c ON c.id=g.operation_id
        WHERE NOT EXISTS(SELECT 1 FROM coin_operations r WHERE r.reverses_id=c.id)`);
      return {
        tasks,
        habits,
        operations,
        experience,
        habitExperience,
        purchases: purchases.map((p) => p.createdAt),
      };
    });
  }
}

export async function readTotalExperience(connection: TaskConnection) {
  const [row] = await connection.getAllAsync<{ total: number }>(
    `SELECT COALESCE((SELECT SUM(completion_xp) FROM tasks), 0)
      + COALESCE((SELECT SUM(xp.value) FROM habit_marks m, json_each(m.mark_xp) xp), 0) AS total`,
  );
  return row.total;
}
