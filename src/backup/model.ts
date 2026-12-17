import { experience } from "../statistics/experience";
import { validateMatrixGroup } from "../matrix/model";
import {
  rewardSoundMetadataKey,
  validateRewardSound,
  completionSoundMetadataKey,
  validateCompletionSound,
} from "../audio/model";
import {
  onboardingMetadataKey,
  validateOnboardingState,
  sectionToursMetadataKey,
  validateSeenSections,
} from "../onboarding/model";
import { addModeMetadataKey, validateAddMode } from "../settings/repository";
import {
  sideMenuMetadataKey,
  validateSideMenu,
  bottomTabsMetadataKey,
  validateBottomTabs,
} from "../navigation/items";
import { validateChecklist, validateTask } from "../tasks/model";
import { SCHEMA_VERSION } from "../database/migrations";
import { parseDate } from "../tasks/dates";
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
function invalid(): never {
  throw new Error("Резервная копия повреждена или имеет неверную структуру.");
}
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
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
export function validateBackupData(
  value: unknown,
): asserts value is BackupData {
  if (
    !record(value) ||
    Object.keys(value).length !== Object.keys(tableColumns).length
  )
    invalid();
  for (const table of Object.keys(tableColumns) as BackupTable[]) {
    const rows = value[table];
    if (!Array.isArray(rows)) invalid();
    const columns: readonly string[] = tableColumns[table];
    for (const row of rows) {
      if (
        !record(row) ||
        Object.keys(row).length !== columns.length ||
        Object.keys(row).some((key) => !columns.includes(key))
      )
        invalid();
      for (const column of columns) {
        const cell = row[column];
        if (cell === null) continue; // Обязательность проверяется схемой SQLite на временной базе.
        if (numeric.has(column)) {
          if (!Number.isSafeInteger(cell)) invalid();
        } else if (typeof cell !== "string") invalid();
        if (dates.has(column) && typeof cell === "string") {
          try {
            parseDate(cell);
          } catch {
            invalid();
          }
        }
        if (
          column.endsWith("_at") &&
          (typeof cell !== "string" || !Number.isFinite(Date.parse(cell)))
        )
          invalid();
        if (
          column === "reminder_time" &&
          (typeof cell !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(cell))
        )
          invalid();
        if (column === "checklist") {
          try {
            if (typeof cell !== "string") invalid();
            validateChecklist(JSON.parse(cell));
          } catch {
            invalid();
          }
        }
        if (column === "weekdays") {
          let days: unknown;
          try {
            days = JSON.parse(String(cell));
          } catch {
            invalid();
          }
          if (
            !Array.isArray(days) ||
            !days.length ||
            new Set(days).size !== days.length ||
            days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
          )
            invalid();
        }
      }
    }
  }
  const data = value as BackupData;
  for (const row of data.app_metadata) {
    if (row.key === sectionToursMetadataKey) {
      try {
        validateSeenSections(JSON.parse(String(row.value)));
      } catch {
        invalid();
      }
    }
    if (row.key === onboardingMetadataKey) {
      try {
        validateOnboardingState(JSON.parse(String(row.value)));
      } catch {
        invalid();
      }
    }
    if (row.key === rewardSoundMetadataKey) {
      try {
        validateRewardSound(JSON.parse(String(row.value)));
      } catch {
        invalid();
      }
    }
    if (row.key === completionSoundMetadataKey) {
      try {
        validateCompletionSound(JSON.parse(String(row.value)));
      } catch {
        invalid();
      }
    }
    if (row.key === addModeMetadataKey) {
      try {
        validateAddMode(JSON.parse(String(row.value)));
      } catch {
        invalid();
      }
    }
    if (row.key === sideMenuMetadataKey) {
      try {
        validateSideMenu(JSON.parse(String(row.value)));
      } catch {
        invalid();
      }
    }
    if (row.key === bottomTabsMetadataKey) {
      try {
        validateBottomTabs(JSON.parse(String(row.value)));
      } catch {
        invalid();
      }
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
  if (
    data.sqlite_sequence.some(
      (row) =>
        !["tasks", "projects", "habits", "goals", "coin_operations"].includes(
          String(row.name),
        ) ||
        typeof row.seq !== "number" ||
        row.seq < 0,
    ) ||
    new Set(data.sqlite_sequence.map((row) => row.name)).size !==
      data.sqlite_sequence.length
  )
    invalid();
  for (const table of [
    "tasks",
    "projects",
    "habits",
    "goals",
    "coin_operations",
  ] as const) {
    if (data[table].some((row) => typeof row.id !== "number" || row.id <= 0))
      invalid();
    const sequence = data.sqlite_sequence.find((row) => row.name === table);
    const maximum = data[table].reduce(
      (max, row) => Math.max(max, Number(row.id)),
      0,
    );
    if (maximum > Number(sequence?.seq ?? 0)) invalid();
  }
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
  for (const mark of data.habit_marks)
    if (
      typeof mark.count !== "number" ||
      mark.count < 0 ||
      (mark.completed === 1) !== mark.count > 0
    )
      invalid();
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
  for (const goal of data.goals)
    if (goal.type === "goal" && goal.deleted_at === null) invalid();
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
  for (const mark of data.habit_marks) {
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

function checkSize(text: string): void {
  let bytes = 0;
  for (const character of text) {
    const point = character.codePointAt(0)!;
    bytes += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
    if (bytes > MAX_BACKUP_BYTES)
      throw new Error("Размер копии превышает 20 МБ.");
  }
}
export async function encodeBackup(
  data: BackupData,
  hash: Hash,
): Promise<string> {
  validateBackupData(data);
  const payload: BackupPayload = {
    app: "ritmo",
    version: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    data,
  };
  const text = JSON.stringify(payload);
  const encoded = JSON.stringify({ payload, checksum: await hash(text) });
  checkSize(encoded);
  return encoded;
}
export async function decodeBackup(
  text: string,
  hash: Hash,
): Promise<BackupPayload> {
  checkSize(text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    invalid();
  }
  if (
    !record(parsed) ||
    !record(parsed.payload) ||
    typeof parsed.checksum !== "string"
  )
    invalid();
  const payload = parsed.payload;
  if (payload.app !== "ritmo") invalid();
  if (
    payload.version !== BACKUP_VERSION ||
    ![9, 10, 11, 12, 13, 14, 15, 16, 17, 18, SCHEMA_VERSION].includes(
      Number(payload.schemaVersion),
    )
  )
    throw new Error(
      "Версия резервной копии не поддерживается. Используйте ту же версию Ritmo.",
    );
  if (
    typeof payload.createdAt !== "string" ||
    !Number.isFinite(Date.parse(payload.createdAt))
  )
    invalid();
  if ((await hash(JSON.stringify(payload))) !== parsed.checksum)
    throw new Error("Контрольная сумма не совпадает. Файл повреждён.");
  if (
    payload.schemaVersion === 9 &&
    record(payload.data) &&
    Array.isArray(payload.data.goals)
  ) {
    // Контрольная сумма проверена до добавления нового поля.
    payload.data.goals = payload.data.goals.map((goal: unknown) => {
      if (!record(goal) || Object.hasOwn(goal, "repeatable")) invalid();
      return { ...goal, repeatable: 0 };
    });
    payload.schemaVersion = 10;
  }
  if (
    payload.schemaVersion === 10 &&
    record(payload.data) &&
    Array.isArray(payload.data.goals)
  ) {
    payload.data.goals = payload.data.goals.map(
      (goal: unknown, index: number) => {
        if (!record(goal)) invalid();
        return {
          ...goal,
          sort_order: goal.sort_order ?? index,
          deadline: goal.deadline ?? null,
        };
      },
    );
    payload.schemaVersion = 11;
  }
  if (payload.schemaVersion === 11 && record(payload.data)) {
    const data = payload.data;
    if (
      !Array.isArray(data.tasks) ||
      !Array.isArray(data.habits) ||
      !Array.isArray(data.habit_marks)
    )
      invalid();
    data.tasks = data.tasks.map((row: unknown) => {
      if (!record(row)) invalid();
      return { ...row, deleted_at: row.deleted_at ?? null };
    });
    data.habits = data.habits.map((row: unknown) => {
      if (!record(row)) invalid();
      return { ...row, repeatable: row.repeatable ?? 0 };
    });
    data.habit_marks = data.habit_marks.map((row: unknown) => {
      if (!record(row)) invalid();
      return { ...row, count: row.count ?? row.completed };
    });
    data.habit_mark_requests ??= [];
    payload.schemaVersion = 12;
  }
  if (payload.schemaVersion === 12 && record(payload.data)) {
    if (!Array.isArray(payload.data.tasks)) invalid();
    payload.data.tasks = payload.data.tasks.map((row: unknown) => {
      if (!record(row)) invalid();
      return { ...row, checklist: row.checklist ?? "[]" };
    });
    payload.schemaVersion = 13;
  }
  if (payload.schemaVersion === 13) payload.schemaVersion = 14;
  if (payload.schemaVersion === 14 && record(payload.data)) {
    if (!Array.isArray(payload.data.tasks)) invalid();
    payload.data.tasks = payload.data.tasks.map((row: unknown) => {
      if (!record(row)) invalid();
      return { ...row, project_id: row.project_id ?? null };
    });
    payload.data.projects ??= [];
    payload.schemaVersion = 15;
  }
  if (payload.schemaVersion === 15 && record(payload.data)) {
    payload.data.notifications ??= [];
    payload.schemaVersion = 16;
  }
  if (payload.schemaVersion === 16 && record(payload.data)) {
    if (
      !Array.isArray(payload.data.tasks) ||
      !Array.isArray(payload.data.app_metadata)
    )
      invalid();
    payload.data.tasks = payload.data.tasks.map((row: unknown) => {
      if (!record(row)) invalid();
      return { ...row, matrix_quadrant: row.matrix_quadrant ?? null };
    });
    payload.data.app_metadata = payload.data.app_metadata.map(
      (row: unknown) => {
        if (!record(row)) invalid();
        if (row.key !== "side_menu") return row;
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
      },
    );
    payload.schemaVersion = 17;
  }
  if (payload.schemaVersion === 17 && record(payload.data)) {
    if (!Array.isArray(payload.data.tasks)) invalid();
    payload.data.task_series ??= [];
    payload.data.tasks = payload.data.tasks.map((row) => {
      if (!record(row)) invalid();
      return { series_id: null, occurrence_date: null, ...row };
    });
    payload.schemaVersion = 18;
  }
  if (payload.schemaVersion === 18 && record(payload.data)) {
    if (
      !Array.isArray(payload.data.tasks) ||
      !Array.isArray(payload.data.habits) ||
      !Array.isArray(payload.data.habit_marks)
    )
      invalid();
    addLegacyExperience(payload.data as BackupData);
    payload.schemaVersion = SCHEMA_VERSION;
  }
  validateBackupData(payload.data);
  return payload as BackupPayload;
}
