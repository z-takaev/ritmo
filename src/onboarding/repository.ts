import { inTransaction } from "../database/transaction";
import type { TaskConnection, TaskDatabase } from "../tasks/repository";
import {
  initialOnboardingState,
  onboardingMetadataKey,
  validateOnboardingState,
  sectionToursMetadataKey,
  validateSeenSections,
  type HintSection,
  type OnboardingState,
} from "./model";
import type { EntrySection } from "./steps";

export class OnboardingRepository {
  constructor(private readonly database: TaskDatabase) {}

  async initialize(freshInstall: boolean): Promise<void> {
    await inTransaction(this.database, (connection) =>
      connection.runAsync(
        "INSERT OR IGNORE INTO app_metadata (key, value) VALUES (?, ?)",
        onboardingMetadataKey,
        JSON.stringify(initialOnboardingState(freshInstall)),
      ),
    );
  }

  async load(
    connection: TaskConnection = this.database,
  ): Promise<OnboardingState> {
    const [row] = await connection.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      onboardingMetadataKey,
    );
    // У старых резервных копий нет маркера: знакомство только предлагается.
    const state: unknown = row
      ? JSON.parse(row.value)
      : initialOnboardingState(false);
    validateOnboardingState(state);
    return state;
  }

  finish(): Promise<OnboardingState> {
    return this.update((state) => ({ ...state, status: "done" }));
  }

  async seenSections(
    connection: TaskConnection = this.database,
  ): Promise<EntrySection[]> {
    const [row] = await connection.getAllAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key = ?",
      sectionToursMetadataKey,
    );
    const value: unknown = row ? JSON.parse(row.value) : [];
    validateSeenSections(value);
    return value;
  }

  finishSection(section: EntrySection): Promise<EntrySection[]> {
    return inTransaction(this.database, async (connection) => {
      const sections = [
        ...new Set([...(await this.seenSections(connection)), section]),
      ];
      validateSeenSections(sections);
      await connection.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        sectionToursMetadataKey,
        JSON.stringify(sections),
      );
      return sections;
    });
  }

  dismissHint(section: HintSection): Promise<OnboardingState> {
    return this.update((state) => ({
      ...state,
      dismissedHints: [...new Set([...state.dismissedHints, section])],
    }));
  }

  private update(
    change: (state: OnboardingState) => OnboardingState,
  ): Promise<OnboardingState> {
    return inTransaction(this.database, async (connection) => {
      const state = change(await this.load(connection));
      validateOnboardingState(state);
      await connection.runAsync(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        onboardingMetadataKey,
        JSON.stringify(state),
      );
      return state;
    });
  }
}
