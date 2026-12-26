import { parseDate } from "../tasks/dates";
import { validateChecklist } from "../tasks/model";
import {
  invalid,
  isRecord,
  tableColumns,
  type BackupData,
  type BackupTable,
} from "./schema";

const numeric = new Set([
  "id",
  "entity_id",
  "completion_xp",
  "project_id",
  "series_id",
  "habit_id",
  "goal_id",
  "operation_id",
  "source_id",
  "cycle",
  "amount",
  "reverses_id",
  "sort_order",
  "reward_override",
  "completed",
  "target",
  "progress",
  "price",
  "seq",
  "repeatable",
  "count",
  "expected_count",
]);
const dates = new Set([
  "start_date",
  "end_date",
  "occurrence_date",
  "deadline",
  "scheduled_date",
  "created_date",
  "archived_date",
  "date",
  "effective_from",
  "source_date",
]);

function validateWeekdays(days: unknown) {
  if (
    !Array.isArray(days) ||
    !days.length ||
    new Set(days).size !== days.length ||
    days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  )
    invalid();
}

function validateCell(column: string, cell: unknown) {
  // Обязательность проверяется схемой SQLite на временной базе.
  if (cell === null) return;
  if (numeric.has(column)) {
    if (!Number.isSafeInteger(cell)) invalid();
    return;
  }
  if (typeof cell !== "string") invalid();
  if (column.endsWith("_at") && !Number.isFinite(Date.parse(cell))) invalid();
  if (column === "reminder_time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(cell))
    invalid();
  try {
    if (dates.has(column)) parseDate(cell);
    if (column === "checklist") validateChecklist(JSON.parse(cell));
    if (column === "weekdays") validateWeekdays(JSON.parse(cell));
  } catch {
    invalid();
  }
}

export function validateTables(value: unknown): asserts value is BackupData {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== Object.keys(tableColumns).length
  )
    invalid();
  for (const table of Object.keys(tableColumns) as BackupTable[]) {
    const rows = value[table];
    if (!Array.isArray(rows)) invalid();
    const columns: readonly string[] = tableColumns[table];
    for (const row of rows) {
      if (!isRecord(row)) invalid();
      const keys = Object.keys(row);
      if (
        keys.length !== columns.length ||
        keys.some((key) => !columns.includes(key))
      )
        invalid();
      for (const column of columns) validateCell(column, row[column]);
    }
  }
}
