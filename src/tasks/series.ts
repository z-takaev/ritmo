import { addDays, localDate, monthDates, parseDate } from "./dates";
import {
  validateChecklist,
  validateTask,
  type RepeatRule,
  type TaskInput,
} from "./model";
import type { TaskConnection } from "./repository";

type Series = {
  id: number;
  start_date: string;
  end_date: string | null;
  weekdays: string;
  template: string;
  project_id: number | null;
};

export function validateRule(start: string, rule: RepeatRule) {
  parseDate(start);
  if (
    !Array.isArray(rule.weekdays) ||
    !rule.weekdays.length ||
    rule.weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  )
    throw new Error("Выберите дни повторения.");
  if (rule.endDate !== null) {
    parseDate(rule.endDate);
    if (
      rule.endDate < start ||
      !Array.from({ length: 7 }, (_, i) => addDays(start, i)).some(
        (date) =>
          date <= rule.endDate! &&
          rule.weekdays.includes(parseDate(date).getDay()),
      )
    )
      throw new Error("В этом периоде нет выбранных дней недели.");
  }
}

function template(input: TaskInput) {
  return {
    title: input.title,
    description: input.description,
    difficulty: input.difficulty,
    rewardOverride: input.rewardOverride,
    matrixQuadrant: input.matrixQuadrant,
    reminderTime: input.reminderTime,
    checklist: input.checklist?.map((item) => ({ ...item, completed: false })),
  };
}

export async function createSeries(
  db: TaskConnection,
  input: TaskInput,
  rule: RepeatRule,
) {
  if (!input.scheduledDate) throw new Error("Укажите начало повторений.");
  validateRule(input.scheduledDate, rule);
  const [series] = await db.getAllAsync<{ id: number }>(
    `INSERT INTO task_series (start_date, end_date, weekdays, template, project_id)
     VALUES (?, ?, ?, ?, ?) RETURNING id`,
    input.scheduledDate,
    rule.endDate,
    JSON.stringify([...new Set(rule.weekdays)]),
    JSON.stringify(template(input)),
    input.projectId ?? null,
  );
  return series.id;
}

// Оригинальная дата остаётся занятой даже после переноса или мягкого удаления.
// Отдельно заполняем просмотренный месяц, не создавая годы записей между датами.
export async function expandSeries(
  db: TaskConnection,
  today = localDate(),
  selected?: string,
) {
  const series = await db.getAllAsync<Series>("SELECT * FROM task_series");
  const now = new Date().toISOString();
  const rules = new Map<number, RepeatRule>();
  for (const row of series) {
    rules.set(row.id, {
      weekdays: JSON.parse(row.weekdays),
      endDate: row.end_date,
    });
    const task = validateTask({
      ...JSON.parse(row.template),
      scheduledDate: row.start_date,
    });
    const from = row.start_date > today ? row.start_date : today;
    const ranges = [[row.start_date, addDays(from, 35)]];
    if (selected) {
      const days = monthDates(selected).flat();
      if (days[days.length - 1] > ranges[0][1])
        ranges.push([days[0], days[days.length - 1]]);
    }
    for (const [first, last] of ranges) {
      const start = first < row.start_date ? row.start_date : first;
      const end = row.end_date && row.end_date < last ? row.end_date : last;
      if (start > end) continue;
      await db.runAsync(
        `WITH RECURSIVE days(day) AS (
          SELECT ? UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < ?
        )
        INSERT INTO tasks (series_id, occurrence_date, scheduled_date, title, description,
          difficulty, reward_override, reminder_time, checklist, project_id, matrix_quadrant,
          created_at, updated_at, sort_order)
        SELECT ?, day, day, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
          (SELECT COALESCE(MAX(sort_order), -1) FROM tasks) + ROW_NUMBER() OVER (ORDER BY day)
        FROM days WHERE CAST(strftime('%w', day) AS INTEGER) IN (SELECT value FROM json_each(?))
          AND NOT EXISTS (SELECT 1 FROM tasks WHERE series_id = ? AND occurrence_date = day)
          AND NOT EXISTS (SELECT 1 FROM tasks WHERE series_id = ? AND scheduled_date = day AND deleted_at IS NULL)`,
        start,
        end,
        row.id,
        task.title,
        task.description,
        task.difficulty,
        task.rewardOverride ?? null,
        task.reminderTime ?? null,
        JSON.stringify(task.checklist ?? []),
        row.project_id,
        task.matrixQuadrant ?? null,
        now,
        now,
        row.weekdays,
        row.id,
        row.id,
      );
    }
  }
  return rules;
}

export async function checkSeriesDate(
  db: TaskConnection,
  id: number,
  date: string | null,
) {
  const [row] = await db.getAllAsync<Series>(
    `SELECT s.* FROM tasks t JOIN task_series s ON s.id=t.series_id
      WHERE t.id=?`,
    id,
  );
  if (!row || !date) return;
  const [other] = await db.getAllAsync<{ occupied: number; generated: number }>(
    `SELECT EXISTS(SELECT 1 FROM tasks WHERE series_id=? AND scheduled_date=? AND id!=? AND deleted_at IS NULL) occupied,
       EXISTS(SELECT 1 FROM tasks WHERE series_id=? AND occurrence_date=?) generated`,
    row.id,
    date,
    id,
    row.id,
    date,
  );
  if (
    other.occupied ||
    (!other.generated &&
      date >= row.start_date &&
      (!row.end_date || date <= row.end_date) &&
      JSON.parse(row.weekdays).includes(parseDate(date).getDay()))
  )
    throw new Error("На этот день уже есть повтор. Выберите другую дату.");
}

export async function updateFollowing(
  db: TaskConnection,
  id: number,
  input: TaskInput,
) {
  const [row] = await db.getAllAsync<{
    series_id: number;
    occurrence_date: string;
    checklist: string;
  }>(
    "SELECT series_id, occurrence_date, checklist FROM tasks WHERE id=? AND series_id IS NOT NULL AND deleted_at IS NULL AND completed_at IS NULL",
    id,
  );
  if (!row) throw new Error("Серия недоступна.");
  if (input.changeRule !== undefined) {
    const rule = input.changeRule;
    const start = row.occurrence_date;
    if (rule) validateRule(start, rule);
    const weekdays = JSON.stringify(rule ? [...new Set(rule.weekdays)] : []);
    const end = rule ? rule.endDate : start;
    await db.runAsync(
      `UPDATE task_series SET start_date=?, end_date=?,
        weekdays=CASE WHEN ?='[]' THEN weekdays ELSE ? END WHERE id=?`,
      start,
      end,
      weekdays,
      weekdays,
      row.series_id,
    );
    // Удалённые вручную дни остаются исключениями. Изменение правила
    // не должно занять даты навсегда или затронуть завершённые дела.
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE tasks SET deleted_at=?, updated_at=?, series_id=NULL, occurrence_date=NULL
       WHERE series_id=? AND occurrence_date>? AND completed_at IS NULL AND deleted_at IS NULL
       AND (occurrence_date>? OR CAST(strftime('%w', occurrence_date) AS INTEGER)
         NOT IN (SELECT value FROM json_each(?)))`,
      now,
      now,
      row.series_id,
      start,
      end ?? "9999-12-31",
      weekdays,
    );
    if (!rule) {
      await db.runAsync(
        "UPDATE task_series SET end_date=? WHERE id=?",
        addDays(start, -1),
        row.series_id,
      );
      await db.runAsync(
        "UPDATE tasks SET series_id=NULL, occurrence_date=NULL WHERE id=?",
        id,
      );
      return;
    }
  }
  const data = template(input);
  const items = (input.checklist ?? []).map(({ id, title }) => ({ id, title }));
  const previous = validateChecklist(JSON.parse(row.checklist)).map(
    ({ id, title }) => ({ id, title }),
  );
  const changedChecklist = JSON.stringify(items) !== JSON.stringify(previous);
  await db.runAsync(
    "UPDATE task_series SET template=?, project_id=? WHERE id=?",
    JSON.stringify(data),
    input.projectId ?? null,
    row.series_id,
  );
  await db.runAsync(
    `UPDATE tasks SET title=?, description=?, difficulty=?, reward_override=?, reminder_time=CASE WHEN scheduled_date IS NULL THEN NULL ELSE ? END,
      project_id=?, matrix_quadrant=?, checklist=CASE WHEN ? THEN ? ELSE checklist END, updated_at=?
     WHERE series_id=? AND occurrence_date>? AND completed_at IS NULL AND deleted_at IS NULL`,
    input.title,
    input.description,
    input.difficulty ?? "medium",
    input.rewardOverride ?? null,
    input.reminderTime ?? null,
    input.projectId ?? null,
    input.matrixQuadrant ?? null,
    changedChecklist ? 1 : 0,
    JSON.stringify(data.checklist ?? []),
    new Date().toISOString(),
    row.series_id,
    row.occurrence_date,
  );
}

export async function stopSeries(db: TaskConnection, id: number) {
  const [row] = await db.getAllAsync<{
    series_id: number;
    occurrence_date: string;
    end_date: string | null;
  }>(
    `SELECT t.series_id, t.occurrence_date, s.end_date FROM tasks t JOIN task_series s ON s.id=t.series_id
      WHERE t.id=? AND t.deleted_at IS NULL`,
    id,
  );
  if (!row) throw new Error("Серия недоступна.");
  const stopped = addDays(row.occurrence_date, -1);
  const now = new Date().toISOString();
  await db.runAsync(
    "UPDATE task_series SET end_date=? WHERE id=?",
    stopped,
    row.series_id,
  );
  await db.runAsync(
    `UPDATE tasks SET deleted_at=?, updated_at=? WHERE series_id=? AND occurrence_date>=?
     AND completed_at IS NULL AND deleted_at IS NULL`,
    now,
    now,
    row.series_id,
    row.occurrence_date,
  );
  return async (connection: TaskConnection) => {
    await connection.runAsync(
      "UPDATE task_series SET end_date=? WHERE id=? AND end_date=?",
      row.end_date,
      row.series_id,
      stopped,
    );
    await connection.runAsync(
      "UPDATE tasks SET deleted_at=NULL, updated_at=? WHERE series_id=? AND deleted_at=? AND occurrence_date>=?",
      new Date().toISOString(),
      row.series_id,
      now,
      row.occurrence_date,
    );
  };
}
