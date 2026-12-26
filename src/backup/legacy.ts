import { SCHEMA_VERSION } from "../database/migrations";
import { sideMenuMetadataKey, validateSideMenu } from "../navigation/items";
import { experience } from "../statistics/experience";
import {
  invalid,
  isRecord,
  MAX_BACKUP_BYTES,
  type BackupData,
  type Cell,
} from "./schema";

export function addLegacyExperience(data: BackupData) {
  const reward = (difficulty: Cell) =>
    experience[difficulty as keyof typeof experience];
  const habits = new Map(
    data.habits.map((row) => [row.id, reward(row.difficulty)]),
  );
  for (const task of data.tasks)
    task.completion_xp = task.completed_at ? reward(task.difficulty) : 0;
  let remaining = Math.floor(MAX_BACKUP_BYTES / 2);
  for (const mark of data.habit_marks) {
    if (
      typeof mark.count !== "number" ||
      !Number.isSafeInteger(mark.count) ||
      mark.count < 0 ||
      mark.count > remaining
    )
      invalid();
    remaining -= mark.count;
    const amount = habits.get(mark.habit_id);
    if (!amount) invalid();
    mark.mark_xp = mark.count
      ? `[${String(amount)
          .concat(",")
          .repeat(mark.count - 1)}${amount}]`
      : "[]";
  }
}

// Обновляем только разобранную копию после проверки её контрольной суммы.
// Каждый шаг готовит данные для следующей версии.
export function upgradeBackup(payload: Record<string, unknown>) {
  const data = payload.data;
  if (!isRecord(data)) invalid();
  if (payload.schemaVersion === 9 && Array.isArray(data.goals)) {
    data.goals = data.goals.map((goal: unknown) => {
      if (!isRecord(goal) || Object.hasOwn(goal, "repeatable")) invalid();
      return { ...goal, repeatable: 0 };
    });
    payload.schemaVersion = 10;
  }
  if (payload.schemaVersion === 10 && Array.isArray(data.goals)) {
    data.goals = data.goals.map((goal: unknown, index: number) => {
      if (!isRecord(goal)) invalid();
      return {
        ...goal,
        sort_order: goal.sort_order ?? index,
        deadline: goal.deadline ?? null,
      };
    });
    payload.schemaVersion = 11;
  }
  if (payload.schemaVersion === 11) {
    if (
      !Array.isArray(data.tasks) ||
      !Array.isArray(data.habits) ||
      !Array.isArray(data.habit_marks)
    )
      invalid();
    data.tasks = data.tasks.map((row: unknown) => {
      if (!isRecord(row)) invalid();
      return { ...row, deleted_at: row.deleted_at ?? null };
    });
    data.habits = data.habits.map((row: unknown) => {
      if (!isRecord(row)) invalid();
      return { ...row, repeatable: row.repeatable ?? 0 };
    });
    data.habit_marks = data.habit_marks.map((row: unknown) => {
      if (!isRecord(row)) invalid();
      return { ...row, count: row.count ?? row.completed };
    });
    data.habit_mark_requests ??= [];
    payload.schemaVersion = 12;
  }
  if (payload.schemaVersion === 12) {
    if (!Array.isArray(data.tasks)) invalid();
    data.tasks = data.tasks.map((row: unknown) => {
      if (!isRecord(row)) invalid();
      return { ...row, checklist: row.checklist ?? "[]" };
    });
    payload.schemaVersion = 13;
  }
  if (payload.schemaVersion === 13) payload.schemaVersion = 14;
  if (payload.schemaVersion === 14) {
    if (!Array.isArray(data.tasks)) invalid();
    data.tasks = data.tasks.map((row: unknown) => {
      if (!isRecord(row)) invalid();
      return { ...row, project_id: row.project_id ?? null };
    });
    data.projects ??= [];
    payload.schemaVersion = 15;
  }
  if (payload.schemaVersion === 15) {
    data.notifications ??= [];
    payload.schemaVersion = 16;
  }
  if (payload.schemaVersion === 16) {
    if (!Array.isArray(data.tasks) || !Array.isArray(data.app_metadata))
      invalid();
    data.tasks = data.tasks.map((row: unknown) => {
      if (!isRecord(row)) invalid();
      return { ...row, matrix_quadrant: row.matrix_quadrant ?? null };
    });
    data.app_metadata = data.app_metadata.map((row: unknown) => {
      if (!isRecord(row)) invalid();
      if (row.key !== sideMenuMetadataKey) return row;
      let menu: unknown;
      try {
        menu = JSON.parse(String(row.value));
      } catch {
        invalid();
      }
      validateSideMenu(menu);
      return {
        ...row,
        value: JSON.stringify(
          menu.includes("Matrix") ? menu : [...menu, "Matrix"],
        ),
      };
    });
    payload.schemaVersion = 17;
  }
  if (payload.schemaVersion === 17) {
    if (!Array.isArray(data.tasks)) invalid();
    data.task_series ??= [];
    data.tasks = data.tasks.map((row) => {
      if (!isRecord(row)) invalid();
      return { series_id: null, occurrence_date: null, ...row };
    });
    payload.schemaVersion = 18;
  }
  if (payload.schemaVersion === 18) {
    if (
      !Array.isArray(data.tasks) ||
      !Array.isArray(data.habits) ||
      !Array.isArray(data.habit_marks)
    )
      invalid();
    addLegacyExperience(data as BackupData);
    payload.schemaVersion = 19;
  }
  if (payload.schemaVersion === 19) {
    data.habit_pauses ??= [];
    payload.schemaVersion = 20;
  }
  if (payload.schemaVersion === 20) {
    if (
      !Array.isArray(data.habit_pauses) ||
      data.habit_pauses.some(
        (row) => !isRecord(row) || typeof row.end_date !== "string",
      )
    )
      invalid();
    payload.schemaVersion = SCHEMA_VERSION;
  }
}
