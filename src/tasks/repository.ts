import {
  checkSeriesDate,
  createSeries,
  expandSeries,
  stopSeries,
  updateFollowing,
} from "./series";
import { localDate, parseDate } from "./dates";
import { validateMatrixGroup, type MatrixGroup } from "../matrix/model";
import {
  type Task,
  type TaskInput,
  validateTask,
  validateChecklist,
} from "./model";
import { inTransaction } from "../database/transaction";
import { award, reverse } from "../coins/ledger";

type SqlValue = string | number | null;
export interface TaskConnection {
  runAsync(sql: string, ...params: SqlValue[]): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, ...params: SqlValue[]): Promise<T[]>;
}

export interface TaskDatabase extends TaskConnection {
  withExclusiveTransactionAsync(
    task: (transaction: TaskConnection) => Promise<void>,
  ): Promise<void>;
}

export class TaskRepository {
  constructor(private readonly database: TaskDatabase) {}

  private async visibleWhere(
    connection: TaskConnection = this.database,
  ): Promise<string> {
    const columns = await connection.getAllAsync<{ name: string }>(
      "PRAGMA table_info(tasks)",
    );
    return columns.some((column) => column.name === "deleted_at")
      ? " AND deleted_at IS NULL"
      : "";
  }

  private async supportsReminders(): Promise<boolean> {
    const columns = await this.database.getAllAsync<{ name: string }>(
      "PRAGMA table_info(tasks)",
    );
    return columns.some((column) => column.name === "reminder_time");
  }

  private async supportsChecklist(): Promise<boolean> {
    const columns = await this.database.getAllAsync<{ name: string }>(
      "PRAGMA table_info(tasks)",
    );
    return columns.some((column) => column.name === "checklist");
  }

  private async supportsMatrix(): Promise<boolean> {
    const columns = await this.database.getAllAsync<{ name: string }>(
      "PRAGMA table_info(tasks)",
    );
    return columns.some((column) => column.name === "matrix_quadrant");
  }

  private async supportsProjects(): Promise<boolean> {
    const columns = await this.database.getAllAsync<{ name: string }>(
      "PRAGMA table_info(tasks)",
    );
    return columns.some((column) => column.name === "project_id");
  }

  private async checkProject(
    connection: TaskConnection,
    projectId: number | null | undefined,
  ): Promise<void> {
    if (projectId == null) return;
    const projects = await connection.getAllAsync(
      "SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL",
      projectId,
    );
    if (!projects.length)
      throw new Error("Проект недоступен. Выберите другой проект.");
  }

  private async supportsSeries() {
    const columns = await this.database.getAllAsync<{ name: string }>(
      "PRAGMA table_info(tasks)",
    );
    return columns.some((column) => column.name === "series_id");
  }

  async list(selected?: string, today = localDate()): Promise<Task[]> {
    const series = await this.supportsSeries();
    const rules = series
      ? await inTransaction(this.database, (db) =>
          expandSeries(db, today, selected),
        )
      : undefined;
    const matrixColumn = (await this.supportsMatrix())
      ? "matrix_quadrant"
      : "NULL";
    const projectColumn = (await this.supportsProjects())
      ? "project_id"
      : "NULL";
    const checklistColumn = (await this.supportsChecklist())
      ? "checklist"
      : "'[]'";
    const reminderColumn = (await this.supportsReminders())
      ? "reminder_time"
      : "NULL";
    const rows = await this.database.getAllAsync<
      Omit<Task, "checklist"> & { checklist: string }
    >(`SELECT id, title, description, ${series ? "series_id AS seriesId, occurrence_date AS occurrenceDate," : ""} ${matrixColumn} AS matrixQuadrant, ${projectColumn} AS projectId,
      scheduled_date AS scheduledDate, completed_at AS completedAt,
      created_at AS createdAt, updated_at AS updatedAt, sort_order AS sortOrder, difficulty, reward_override AS rewardOverride, ${reminderColumn} AS reminderTime, ${checklistColumn} AS checklist
      FROM tasks WHERE 1 = 1${await this.visibleWhere()} ORDER BY sort_order, id`);
    return rows.map(({ seriesId, occurrenceDate, ...task }) => ({
      ...task,
      ...(seriesId == null
        ? {}
        : { seriesId, occurrenceDate, seriesRule: rules?.get(seriesId) }),
      checklist: validateChecklist(JSON.parse(task.checklist)),
    }));
  }

  async create(input: TaskInput): Promise<void> {
    const task = validateTask(input);
    const hasMatrix = await this.supportsMatrix();
    if (!hasMatrix && task.matrixQuadrant != null)
      throw new Error("Обновите базу для использования матрицы.");
    const hasProjects = await this.supportsProjects();
    if (!hasProjects && task.projectId != null)
      throw new Error("Обновите базу для использования проектов.");
    const hasChecklist = await this.supportsChecklist();
    if (!hasChecklist && task.checklist?.length)
      throw new Error("Обновите базу для использования чеклиста.");
    const hasReminders = await this.supportsReminders();
    if (!hasReminders && task.reminderTime != null)
      throw new Error("Обновите базу для использования напоминаний.");
    const now = new Date().toISOString();
    await inTransaction(this.database, async (transaction) => {
      await this.checkProject(transaction, task.projectId);
      if (task.repeat) {
        await createSeries(transaction, task, task.repeat);
        await expandSeries(
          transaction,
          localDate(),
          task.scheduledDate ?? undefined,
        );
        return;
      }
      const dates = task.dates
        ? [...new Set(task.dates)].sort()
        : [task.scheduledDate];
      if (!dates.length) throw new Error("Выберите хотя бы одну дату.");
      for (const date of dates) {
        if (date !== null) parseDate(date);
        await transaction.runAsync(
          `INSERT INTO tasks
      (title, description, scheduled_date, created_at, updated_at, difficulty, reward_override${hasReminders ? ", reminder_time" : ""}${hasChecklist ? ", checklist" : ""}${hasProjects ? ", project_id" : ""}${hasMatrix ? ", matrix_quadrant" : ""}, sort_order)
      SELECT ?, ?, ?, ?, ?, ?, ?${hasReminders ? ", ?" : ""}${hasChecklist ? ", ?" : ""}${hasProjects ? ", ?" : ""}${hasMatrix ? ", ?" : ""}, COALESCE(MAX(sort_order), -1) + 1 FROM tasks`,
          task.title,
          task.description,
          date,
          now,
          now,
          task.difficulty,
          task.rewardOverride ?? null,
          ...(hasReminders ? [task.reminderTime ?? null] : []),
          ...(hasChecklist ? [JSON.stringify(task.checklist ?? [])] : []),
          ...(hasProjects ? [task.projectId ?? null] : []),
          ...(hasMatrix ? [task.matrixQuadrant ?? null] : []),
        );
      }
    });
  }

  async checkItem(id: number, itemId: string, completed: boolean) {
    await inTransaction(this.database, async (db) => {
      const [row] = await db.getAllAsync<{ checklist: string }>(
        "SELECT checklist FROM tasks WHERE id=? AND deleted_at IS NULL",
        id,
      );
      if (!row) throw new Error("Задача не найдена.");
      const items = validateChecklist(JSON.parse(row.checklist));
      const item = items.find((entry) => entry.id === itemId);
      if (!item) throw new Error("Пункт больше не существует.");
      if (item.completed === completed) return;
      item.completed = completed;
      await db.runAsync(
        "UPDATE tasks SET checklist=?, updated_at=? WHERE id=?",
        JSON.stringify(items),
        new Date().toISOString(),
        id,
      );
    });
  }

  async deleteFollowing(id: number) {
    const undo = await inTransaction(this.database, (db) => stopSeries(db, id));
    return () => inTransaction(this.database, undo);
  }

  async update(id: number, input: TaskInput, following = false): Promise<void> {
    const task = validateTask(input);
    const hasMatrix = await this.supportsMatrix();
    if (!hasMatrix && task.matrixQuadrant != null)
      throw new Error("Обновите базу для использования матрицы.");
    const hasProjects = await this.supportsProjects();
    if (!hasProjects && task.projectId != null)
      throw new Error("Обновите базу для использования проектов.");
    const hasChecklist = await this.supportsChecklist();
    if (!hasChecklist && task.checklist?.length)
      throw new Error("Обновите базу для использования чеклиста.");
    const hasReminders = await this.supportsReminders();
    if (!hasReminders && task.reminderTime != null)
      throw new Error("Обновите базу для использования напоминаний.");
    const series = await this.supportsSeries();
    const result = await inTransaction(this.database, async (transaction) => {
      await this.checkProject(transaction, task.projectId);
      if (series) await checkSeriesDate(transaction, id, task.scheduledDate);
      if (following) await updateFollowing(transaction, id, task);
      else if (input.changeRule !== undefined)
        throw new Error("Расписание меняется для последующих повторов.");
      if (task.repeat) {
        if (!task.scheduledDate) throw new Error("Укажите начало повторений.");
        if (
          !task.repeat.weekdays.includes(parseDate(task.scheduledDate).getDay())
        )
          throw new Error("Включите день первой задачи в расписание.");
        const seriesId = await createSeries(transaction, task, task.repeat);
        const linked = await transaction.runAsync(
          "UPDATE tasks SET series_id=?, occurrence_date=? WHERE id=? AND series_id IS NULL AND deleted_at IS NULL",
          seriesId,
          task.scheduledDate,
          id,
        );
        if (!linked.changes) throw new Error("Задача уже входит в серию.");
      }
      return transaction.runAsync(
        `UPDATE tasks SET title = ?, description = ?,
      scheduled_date = ?, difficulty = ?, reward_override = CASE WHEN ? THEN ? ELSE reward_override END${hasReminders ? ", reminder_time = CASE WHEN ? IS NULL THEN NULL WHEN ? THEN ? ELSE reminder_time END" : ""}${hasChecklist ? ", checklist = CASE WHEN ? THEN ? ELSE checklist END" : ""}${hasProjects ? ", project_id = CASE WHEN ? THEN ? ELSE project_id END" : ""}${hasMatrix ? ", matrix_quadrant = CASE WHEN ? THEN ? ELSE matrix_quadrant END" : ""}, updated_at = ? WHERE id = ?${await this.visibleWhere(transaction)}`,
        task.title,
        task.description,
        task.scheduledDate,
        task.difficulty,
        input.rewardOverride !== undefined ? 1 : 0,
        task.rewardOverride ?? null,
        ...(hasReminders
          ? [
              task.scheduledDate,
              input.reminderTime !== undefined ? 1 : 0,
              task.reminderTime ?? null,
            ]
          : []),
        ...(hasChecklist
          ? [
              input.checklist !== undefined ? 1 : 0,
              JSON.stringify(task.checklist ?? []),
            ]
          : []),
        ...(hasProjects
          ? [input.projectId !== undefined ? 1 : 0, task.projectId ?? null]
          : []),
        ...(hasMatrix
          ? [
              input.matrixQuadrant !== undefined ? 1 : 0,
              task.matrixQuadrant ?? null,
            ]
          : []),
        new Date().toISOString(),
        id,
      );
    });
    if (!result.changes) throw new Error("Задача не найдена.");
  }

  async moveToMatrix(id: number, quadrant: MatrixGroup): Promise<void> {
    validateMatrixGroup(quadrant);
    await inTransaction(this.database, async (transaction) => {
      const [task] = await transaction.getAllAsync<{
        matrixQuadrant: MatrixGroup;
      }>(
        `SELECT matrix_quadrant AS matrixQuadrant FROM tasks WHERE id = ?${await this.visibleWhere(transaction)}`,
        id,
      );
      if (!task) throw new Error("Задача не найдена.");
      if (task.matrixQuadrant === quadrant) return;
      await transaction.runAsync(
        "UPDATE tasks SET matrix_quadrant = ?, updated_at = ? WHERE id = ?",
        quadrant,
        new Date().toISOString(),
        id,
      );
    });
  }

  async completionTimestamp(id: number): Promise<string | null> {
    const [task] = await this.database.getAllAsync<{
      completedAt: string | null;
    }>("SELECT completed_at AS completedAt FROM tasks WHERE id = ?", id);
    return task?.completedAt ?? null;
  }

  async setCompleted(
    id: number,
    completed: boolean,
    expectedCompletedAt?: string,
  ): Promise<boolean> {
    return (await this.recordCompletion(id, completed, expectedCompletedAt))
      .changed;
  }

  async recordCompletion(
    id: number,
    completed: boolean,
    expectedCompletedAt?: string,
    expectedDate?: string,
  ) {
    return inTransaction(this.database, async (transaction) => {
      const tasks = await transaction.getAllAsync<{
        scheduledDate: string | null;
        title: string;
        difficulty: Task["difficulty"];
        rewardOverride: number | null;
        completedAt: string | null;
      }>(
        `SELECT scheduled_date AS scheduledDate, title, difficulty, reward_override AS rewardOverride, completed_at AS completedAt FROM tasks WHERE id = ?${await this.visibleWhere(transaction)}`,
        id,
      );
      if (!tasks.length) throw new Error("Задача не найдена.");
      const task = tasks[0];
      if (
        (expectedCompletedAt !== undefined &&
          task.completedAt !== expectedCompletedAt) ||
        (expectedDate !== undefined && task.scheduledDate !== expectedDate)
      )
        throw new Error("Задача уже изменена. Обновите экран.");
      const now = new Date().toISOString();
      const result = await transaction.runAsync(
        `UPDATE tasks SET completed_at = ?, updated_at = ?
        WHERE id = ? AND completed_at IS ${completed ? "NULL" : "NOT NULL"}`,
        completed ? now : null,
        now,
        id,
      );
      if (!result.changes)
        return { changed: false, amount: 0, completedAt: null };
      const source = { type: "task" as const, id, label: task.title };
      const amount = completed
        ? await award(transaction, source, task.difficulty, task.rewardOverride)
        : 0;
      if (!completed) await reverse(transaction, source);
      return { changed: true, amount, completedAt: completed ? now : null };
    });
  }

  async reorder(ids: readonly number[]): Promise<void> {
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1)
    ) {
      throw new Error("Некорректный порядок задач.");
    }
    await inTransaction(this.database, async (transaction) => {
      const tasks = await transaction.getAllAsync<{
        id: number;
        sortOrder: number;
      }>(
        `SELECT id, sort_order AS sortOrder FROM tasks WHERE 1 = 1${await this.visibleWhere(transaction)} ORDER BY sort_order, id`,
      );
      const selected = new Set(ids);
      const slots = tasks.filter((task) => selected.has(task.id));
      if (slots.length !== ids.length)
        throw new Error("Список задач изменился. Повторите попытку.");
      // Видимые задачи занимают прежние позиции подмножества. Скрытые фильтром не двигаются.
      for (let index = 0; index < ids.length; index++) {
        await transaction.runAsync(
          "UPDATE tasks SET sort_order = ? WHERE id = ?",
          slots[index].sortOrder,
          ids[index],
        );
      }
    });
  }

  async restore(id: number): Promise<void> {
    await inTransaction(this.database, (connection) =>
      connection.runAsync(
        "UPDATE tasks SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL",
        new Date().toISOString(),
        id,
      ),
    );
  }

  async delete(id: number): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      if (await this.visibleWhere(connection))
        await connection.runAsync(
          "UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
          new Date().toISOString(),
          new Date().toISOString(),
          id,
        );
      else await connection.runAsync("DELETE FROM tasks WHERE id = ?", id);
    });
  }
}
