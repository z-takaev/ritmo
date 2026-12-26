import {
  rewardSoundMetadataKey,
  validateRewardSound,
  type RewardSoundId,
  completionSoundMetadataKey,
  validateCompletionSound,
  type CompletionSoundId,
} from "../audio/model";
import {
  defaultSideMenu,
  calendarMenuMetadataKey,
  sideMenuMetadataKey,
  validateSideMenu,
  type SideMenuRouteName,
  bottomTabsMetadataKey,
  defaultBottomTabs,
  validateBottomTabs,
  type MainRouteName,
} from "../navigation/items";
import { inTransaction } from "../database/transaction";
import { newYearPreference } from "../newYear/model";
import type { TaskDatabase } from "../tasks/repository";
export type AddMode = "standard" | "voice";
export const addModeMetadataKey = "add_mode";
export function validateAddMode(value: unknown): asserts value is AddMode {
  if (value !== "standard" && value !== "voice")
    throw new Error("Некорректный режим добавления.");
}
export type ThemePreference = "system" | "light" | "dark";
export class SettingsRepository {
  constructor(private readonly database: TaskDatabase) {}
  async newYearEnabled(year: number): Promise<boolean> {
    const [row] = await this.database.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      newYearPreference(year),
    );
    return row?.value !== "false";
  }
  async saveNewYear(year: number, enabled: boolean): Promise<void> {
    await inTransaction(this.database, (transaction) =>
      transaction.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        newYearPreference(year),
        JSON.stringify(enabled),
      ),
    );
  }
  async rewardSound(): Promise<RewardSoundId> {
    const [row] = await this.database.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      rewardSoundMetadataKey,
    );
    const value: unknown = row ? JSON.parse(row.value) : "purchase";
    validateRewardSound(value);
    return value;
  }
  async saveRewardSound(value: RewardSoundId): Promise<void> {
    validateRewardSound(value);
    await inTransaction(this.database, (transaction) =>
      transaction.runAsync(
        "INSERT INTO app_metadata VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rewardSoundMetadataKey,
        JSON.stringify(value),
      ),
    );
  }
  async completionSound(): Promise<CompletionSoundId> {
    const [row] = await this.database.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      completionSoundMetadataKey,
    );
    const value: unknown = row ? JSON.parse(row.value) : "classic";
    validateCompletionSound(value);
    return value;
  }
  async saveCompletionSound(value: CompletionSoundId): Promise<void> {
    validateCompletionSound(value);
    await inTransaction(this.database, (transaction) =>
      transaction.runAsync(
        "INSERT INTO app_metadata VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        completionSoundMetadataKey,
        JSON.stringify(value),
      ),
    );
  }
  async addMode(): Promise<AddMode> {
    const [row] = await this.database.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      addModeMetadataKey,
    );
    const value: unknown = row ? JSON.parse(row.value) : "standard";
    validateAddMode(value);
    return value;
  }
  async saveAddMode(value: AddMode): Promise<void> {
    validateAddMode(value);
    await inTransaction(this.database, (transaction) =>
      transaction.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        addModeMetadataKey,
        JSON.stringify(value),
      ),
    );
  }
  async bottomTabs(): Promise<MainRouteName[]> {
    const [row] = await this.database.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      bottomTabsMetadataKey,
    );
    if (!row) return [...defaultBottomTabs];
    const value: unknown = JSON.parse(row.value);
    validateBottomTabs(value);
    return value;
  }
  async saveBottomTabs(value: MainRouteName[]): Promise<void> {
    validateBottomTabs(value);
    await inTransaction(this.database, (transaction) =>
      transaction.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        bottomTabsMetadataKey,
        JSON.stringify(value),
      ),
    );
  }
  async sideMenu(): Promise<SideMenuRouteName[]> {
    const [row] = await this.database.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      sideMenuMetadataKey,
    );
    const value: unknown = row ? JSON.parse(row.value) : [...defaultSideMenu];
    validateSideMenu(value);
    // Один раз показываем новый раздел и в ранее настроенном меню.
    // Последующее скрытие, включая пустое меню, сохраняется без изменений.
    if (row && !value.includes("Calendar")) {
      const marker = await this.database.getAllAsync<{ value: string }>(
        "SELECT value FROM app_metadata WHERE key = ?",
        calendarMenuMetadataKey,
      );
      if (!marker.length) {
        const upgraded = [...value];
        const todayIndex = upgraded.indexOf("Tasks");
        upgraded.splice(
          todayIndex < 0 ? upgraded.length : todayIndex + 1,
          0,
          "Calendar",
        );
        await this.saveSideMenu(upgraded);
        return upgraded;
      }
    }
    return value;
  }
  async saveSideMenu(value: SideMenuRouteName[]): Promise<void> {
    validateSideMenu(value);
    await inTransaction(this.database, async (transaction) => {
      await transaction.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        sideMenuMetadataKey,
        JSON.stringify(value),
      );
      await transaction.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        calendarMenuMetadataKey,
        "true",
      );
    });
  }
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
