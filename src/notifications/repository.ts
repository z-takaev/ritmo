import { inTransaction } from "../database/transaction";
import type { TaskDatabase } from "../tasks/repository";
export type AppNotification = {
  event_key: string;
  title: string;
  message: string;
  entity_type: "task" | "habit" | "goal";
  entity_id: number;
  created_at: string;
  read_at: string | null;
};
export type NotificationEvent = {
  key: string;
  title: string;
  message: string;
  type: AppNotification["entity_type"];
  id: number;
  at: string;
};
export class NotificationRepository {
  constructor(private readonly database: TaskDatabase) {}
  list(): Promise<AppNotification[]> {
    return this.database.getAllAsync<AppNotification>(
      "SELECT event_key, title, message, entity_type, entity_id, created_at, read_at FROM notifications WHERE deleted_at IS NULL ORDER BY created_at DESC, event_key DESC",
    );
  }
  async add(events: readonly NotificationEvent[]): Promise<void> {
    if (!events.length) return;
    await inTransaction(this.database, async (connection) => {
      for (const event of events)
        await connection.runAsync(
          "INSERT OR IGNORE INTO notifications VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)",
          event.key,
          event.title,
          event.message,
          event.type,
          event.id,
          event.at,
        );
    });
  }
  async markRead(keys: readonly string[]): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      const now = new Date().toISOString();
      for (const key of keys)
        await connection.runAsync(
          "UPDATE notifications SET read_at = ? WHERE event_key = ? AND read_at IS NULL AND deleted_at IS NULL",
          now,
          key,
        );
    });
  }
  async remove(key?: string): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      await connection.runAsync(
        `UPDATE notifications SET deleted_at = ? WHERE deleted_at IS NULL${key === undefined ? "" : " AND event_key = ?"}`,
        new Date().toISOString(),
        ...(key === undefined ? [] : [key]),
      );
    });
  }
}
