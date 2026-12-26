export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
export const tableColumns = {
  app_metadata: ["key", "value"],
  app_settings: ["id", "theme"],
  projects: [
    "id",
    "title",
    "color",
    "sort_order",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  task_series: [
    "id",
    "start_date",
    "end_date",
    "weekdays",
    "template",
    "project_id",
  ],
  tasks: [
    "id",
    "completion_xp",
    "series_id",
    "occurrence_date",
    "project_id",
    "matrix_quadrant",
    "title",
    "description",
    "checklist",
    "scheduled_date",
    "priority",
    "completed_at",
    "created_at",
    "updated_at",
    "sort_order",
    "difficulty",
    "reward_override",
    "reminder_time",
    "deleted_at",
  ],
  habits: [
    "id",
    "title",
    "difficulty",
    "reward_override",
    "created_date",
    "archived_date",
    "created_at",
    "updated_at",
    "sort_order",
    "deleted_at",
    "repeatable",
  ],
  habit_mark_requests: [
    "request_key",
    "habit_id",
    "date",
    "expected_count",
    "count",
    "created_at",
  ],
  habit_pauses: ["habit_id", "start_date", "end_date"],
  habit_schedules: ["habit_id", "effective_from", "weekdays"],
  habit_marks: [
    "habit_id",
    "date",
    "completed",
    "updated_at",
    "count",
    "mark_xp",
  ],
  coin_rates: ["difficulty", "amount"],
  coin_operations: [
    "id",
    "operation_key",
    "source_key",
    "source_type",
    "source_id",
    "source_date",
    "cycle",
    "kind",
    "amount",
    "label",
    "created_at",
    "reverses_id",
  ],
  goals: [
    "id",
    "type",
    "title",
    "condition",
    "reward",
    "target",
    "progress",
    "price",
    "purchased_at",
    "created_at",
    "updated_at",
    "deleted_at",
    "repeatable",
    "sort_order",
    "deadline",
  ],
  goal_purchases: ["goal_id", "operation_id"],
  notifications: [
    "event_key",
    "title",
    "message",
    "entity_type",
    "entity_id",
    "created_at",
    "read_at",
    "deleted_at",
  ],
  sqlite_sequence: ["name", "seq"],
} as const;
export type BackupTable = keyof typeof tableColumns;
export type Cell = string | number | null;
export type BackupData = Record<BackupTable, Record<string, Cell>[]>;
export type BackupPayload = {
  app: "ritmo";
  version: number;
  schemaVersion: number;
  createdAt: string;
  data: BackupData;
};
export type Hash = (value: string) => Promise<string>;

export function invalid(): never {
  throw new Error("Резервная копия повреждена или имеет неверную структуру.");
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
