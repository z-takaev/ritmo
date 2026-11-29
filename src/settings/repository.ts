import { inTransaction } from "../database/transaction";
import type { TaskDatabase } from "../tasks/repository";
export type ThemePreference = "system" | "light" | "dark";
export class SettingsRepository {
  constructor(private readonly database: TaskDatabase) {}
  async theme(): Promise<ThemePreference> {
    const [row] = await this.database.getAllAsync<{ theme: ThemePreference }>(
      "SELECT theme FROM app_settings WHERE id = 1",
    );
    if (!row) throw new Error("Настройки недоступны.");
    return row.theme;
  }
  async saveTheme(theme: ThemePreference): Promise<void> {
    if (!["system", "light", "dark"].includes(theme))
      throw new Error("Некорректная тема.");
    await inTransaction(this.database, (transaction) =>
      transaction.runAsync(
        "UPDATE app_settings SET theme = ? WHERE id = 1",
        theme,
      ),
    );
  }
}
