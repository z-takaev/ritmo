import { inTransaction } from "../database/transaction";
import type { TaskDatabase } from "../tasks/repository";

export const welcomePendingKey = "welcome_pending_v1";

export class WelcomeRepository {
  constructor(private readonly database: TaskDatabase) {}

  async initialize(freshInstall: boolean): Promise<void> {
    if (!freshInstall) return;
    await inTransaction(this.database, (connection) =>
      connection.runAsync(
        "INSERT OR IGNORE INTO app_metadata (key, value) VALUES (?, '1')",
        welcomePendingKey,
      ),
    );
  }

  async welcomePending(): Promise<boolean> {
    const rows = await this.database.getAllAsync(
      "SELECT 1 FROM app_metadata WHERE key = ? AND value = '1'",
      welcomePendingKey,
    );
    return rows.length > 0;
  }

  async finishWelcome(): Promise<void> {
    await inTransaction(this.database, (connection) =>
      connection.runAsync(
        "DELETE FROM app_metadata WHERE key = ?",
        welcomePendingKey,
      ),
    );
  }
}
