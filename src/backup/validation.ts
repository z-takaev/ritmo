import {
  rewardSoundMetadataKey,
  validateRewardSound,
  completionSoundMetadataKey,
  validateCompletionSound,
} from "../audio/model";
import { validateMatrixGroup } from "../matrix/model";
import {
  sideMenuMetadataKey,
  validateSideMenu,
  bottomTabsMetadataKey,
  validateBottomTabs,
} from "../navigation/items";
import { addModeMetadataKey, validateAddMode } from "../settings/repository";
import { validateTask } from "../tasks/model";
import { invalid, type BackupData, type BackupTable } from "./schema";
import { validateTables } from "./validateTables";

const metadataValidators = new Map<string, (value: unknown) => void>([
  [rewardSoundMetadataKey, validateRewardSound],
  [completionSoundMetadataKey, validateCompletionSound],
  [addModeMetadataKey, validateAddMode],
  [sideMenuMetadataKey, validateSideMenu],
  [bottomTabsMetadataKey, validateBottomTabs],
]);

function validateSettings(data: BackupData) {
  for (const row of data.app_metadata) {
    if (
      /^new_year_\d{4}$/.test(String(row.key)) &&
      row.value !== "true" &&
      row.value !== "false"
    )
      invalid();
    if (typeof row.key !== "string") continue;
    const validate = metadataValidators.get(row.key);
    if (!validate) continue;
    try {
      validate(JSON.parse(String(row.value)));
    } catch {
      invalid();
    }
  }
  if (data.app_settings.length !== 1 || data.app_settings[0].id !== 1)
    invalid();
  if (
    data.coin_rates.length !== 3 ||
    !["low", "medium", "high"].every((difficulty) =>
      data.coin_rates.some((row) => row.difficulty === difficulty),
    )
  )
    invalid();
}

const sequenceTables: BackupTable[] = [
  "tasks",
  "projects",
  "habits",
  "goals",
  "coin_operations",
];

function validateSequences(data: BackupData) {
  if (
    data.sqlite_sequence.some(
      (row) =>
        !sequenceTables.some((table) => table === row.name) ||
        typeof row.seq !== "number" ||
        row.seq < 0,
    ) ||
    new Set(data.sqlite_sequence.map((row) => row.name)).size !==
      data.sqlite_sequence.length
  )
    invalid();
  for (const table of sequenceTables) {
    if (data[table].some((row) => typeof row.id !== "number" || row.id <= 0))
      invalid();
    const sequence = data.sqlite_sequence.find((row) => row.name === table);
    const maximum = data[table].reduce(
      (max, row) => Math.max(max, Number(row.id)),
      0,
    );
    if (maximum > Number(sequence?.seq ?? 0)) invalid();
  }
}

function validateCoinOperations(data: BackupData) {
  for (const operation of data.coin_operations) {
    if (typeof operation.cycle !== "number" || operation.cycle < 1) invalid();
    if (
      operation.source_id !== null &&
      (typeof operation.source_id !== "number" || operation.source_id < 1)
    )
      invalid();
    if (operation.kind === "adjustment") {
      if (
        operation.source_type !== "adjustment" ||
        operation.source_id !== null ||
        operation.source_date !== null ||
        operation.reverses_id !== null ||
        typeof operation.operation_key !== "string" ||
        !operation.operation_key.startsWith("adjustment:") ||
        operation.source_key !== operation.operation_key
      )
        invalid();
    } else if (operation.kind === "refund") {
      if (
        operation.source_type !== "spend" ||
        operation.source_id === null ||
        typeof operation.reverses_id !== "number" ||
        operation.operation_key !== `refund:${operation.reverses_id}` ||
        operation.source_date !== null
      )
        invalid();
    } else if (operation.kind === "spend") {
      if (
        operation.source_type !== "spend" ||
        typeof operation.operation_key !== "string" ||
        !operation.operation_key.startsWith("spend:") ||
        operation.source_key !== operation.operation_key
      )
        invalid();
    } else {
      if (
        !["task", "habit"].includes(String(operation.source_type)) ||
        operation.source_id === null
      )
        invalid();
      if (operation.source_type === "habit" && operation.source_date === null)
        invalid();
      const expected = `${operation.source_type}:${operation.source_id}${operation.source_type === "habit" ? `:${operation.source_date}` : ""}`;
      if (operation.source_key !== expected) invalid();
    }
  }
}

function validateHabitMarks(data: BackupData) {
  const ends = new Map<number, string | null>();
  const habits = new Set(data.habits.map((item) => item.id));
  const intervals = [...data.habit_pauses].sort((a, b) =>
    String(a.start_date).localeCompare(String(b.start_date)),
  );
  for (const { habit_id: id, start_date: start, end_date: end } of intervals) {
    if (
      typeof id !== "number" ||
      !habits.has(id) ||
      typeof start !== "string" ||
      (end !== null && (typeof end !== "string" || start >= end)) ||
      ends.get(id) === null ||
      (ends.get(id) ?? "") > start
    )
      invalid();
    ends.set(id, end);
  }
  for (const mark of data.habit_marks) {
    if (typeof mark.count !== "number" || mark.count < 0) invalid();
    const completed = mark.count > 0;
    if ((mark.completed === 1) !== completed) invalid();
    if (typeof mark.mark_xp !== "string") invalid();
    try {
      const values = JSON.parse(mark.mark_xp);
      if (
        !Array.isArray(values) ||
        values.length !== mark.count ||
        values.some((value) => ![5, 10, 20].includes(value))
      )
        invalid();
    } catch {
      invalid();
    }
  }
  for (const request of data.habit_mark_requests)
    if (
      typeof request.request_key !== "string" ||
      !request.request_key.trim() ||
      typeof request.expected_count !== "number" ||
      request.expected_count < 0 ||
      typeof request.count !== "number" ||
      request.count < 0 ||
      Math.abs(request.count - request.expected_count) !== 1
    )
      invalid();
}

function validateProjectsAndTasks(data: BackupData) {
  for (const project of data.projects) {
    if (
      typeof project.title !== "string" ||
      !project.title.trim() ||
      typeof project.color !== "string" ||
      !/^#[0-9a-f]{6}$/i.test(project.color)
    )
      invalid();
  }
  const activeProjects = new Set(
    data.projects
      .filter((project) => project.deleted_at === null)
      .map((project) => project.id),
  );
  const seriesIds = new Set(data.task_series.map((row) => row.id));
  for (const row of data.task_series) {
    if (
      typeof row.id !== "number" ||
      row.id < 1 ||
      typeof row.start_date !== "string" ||
      typeof row.weekdays !== "string" ||
      typeof row.template !== "string" ||
      (row.project_id !== null && !activeProjects.has(row.project_id))
    )
      invalid();
    try {
      validateTask({
        ...JSON.parse(row.template),
        scheduledDate: row.start_date,
      });
    } catch {
      invalid();
    }
  }
  for (const task of data.tasks) {
    if (
      task.completed_at === null
        ? task.completion_xp !== 0
        : ![5, 10, 20].includes(Number(task.completion_xp))
    )
      invalid();
    if (
      (task.series_id === null) !== (task.occurrence_date === null) ||
      (task.series_id !== null && !seriesIds.has(task.series_id))
    )
      invalid();
    try {
      validateMatrixGroup(task.matrix_quadrant);
    } catch {
      invalid();
    }
    if (
      task.project_id !== null &&
      (!Number.isSafeInteger(task.project_id) ||
        !activeProjects.has(task.project_id))
    )
      invalid();
    if (task.reminder_time !== null && task.scheduled_date === null) invalid();
    if (typeof task.checklist !== "string") invalid();
  }
}

export function validateBackupData(
  value: unknown,
): asserts value is BackupData {
  validateTables(value);
  validateSettings(value);
  validateSequences(value);
  validateCoinOperations(value);
  validateHabitMarks(value);
  if (
    value.goals.some((goal) => goal.type === "goal" && goal.deleted_at === null)
  )
    invalid();
  validateProjectsAndTasks(value);
}
