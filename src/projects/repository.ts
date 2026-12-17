import { inTransaction } from "../database/transaction";
import type { TaskDatabase } from "../tasks/repository";
import { validateProject, type Project, type ProjectInput } from "./model";

export type ProjectRemoval = {
  id: number;
  taskIds: number[];
  seriesIds?: number[];
  detachedAt: string;
};
export class ProjectRepository {
  constructor(private readonly database: TaskDatabase) {}
  async list(): Promise<Project[]> {
    const rows = await this.database.getAllAsync<Project>(
      "SELECT id, title, color, sort_order AS sortOrder FROM projects WHERE deleted_at IS NULL ORDER BY sort_order, id",
    );
    return rows.map((row) => ({ ...row }));
  }
  async create(input: ProjectInput): Promise<number> {
    const project = validateProject(input);
    return inTransaction(this.database, async (connection) => {
      const now = new Date().toISOString();
      await connection.runAsync(
        `INSERT INTO projects (title, color, created_at, updated_at, sort_order)
        SELECT ?, ?, ?, ?, COALESCE(MAX(sort_order), -1) + 1 FROM projects`,
        project.title,
        project.color,
        now,
        now,
      );
      const [row] = await connection.getAllAsync<{ id: number }>(
        "SELECT last_insert_rowid() AS id",
      );
      return row.id;
    });
  }
  async update(id: number, input: ProjectInput): Promise<void> {
    const project = validateProject(input);
    await inTransaction(this.database, async (connection) => {
      const result = await connection.runAsync(
        "UPDATE projects SET title = ?, color = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
        project.title,
        project.color,
        new Date().toISOString(),
        id,
      );
      if (!result.changes) throw new Error("Проект не найден.");
    });
  }
  async remove(id: number): Promise<ProjectRemoval> {
    return inTransaction(this.database, async (connection) => {
      const detachedAt = new Date().toISOString();
      const result = await connection.runAsync(
        "UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
        detachedAt,
        detachedAt,
        id,
      );
      if (!result.changes) throw new Error("Проект не найден.");
      const tasks = await connection.getAllAsync<{ id: number }>(
        "SELECT id FROM tasks WHERE project_id = ?",
        id,
      );
      await connection.runAsync(
        "UPDATE tasks SET project_id = NULL, updated_at = ? WHERE project_id = ?",
        detachedAt,
        id,
      );
      const [seriesTable] = await connection.getAllAsync(
        "SELECT name FROM sqlite_master WHERE name='task_series'",
      );
      const series = seriesTable
        ? await connection.getAllAsync<{ id: number }>(
            "UPDATE task_series SET project_id=NULL WHERE project_id=? RETURNING id",
            id,
          )
        : [];
      return {
        id,
        taskIds: tasks.map((task) => task.id),
        detachedAt,
        ...(series.length ? { seriesIds: series.map((row) => row.id) } : {}),
      };
    });
  }
  async restore(removal: ProjectRemoval): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      const now = new Date().toISOString();
      const result = await connection.runAsync(
        "UPDATE projects SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at = ?",
        now,
        removal.id,
        removal.detachedAt,
      );
      if (!result.changes) return;
      for (const id of removal.seriesIds ?? [])
        await connection.runAsync(
          "UPDATE task_series SET project_id=? WHERE id=? AND project_id IS NULL",
          removal.id,
          id,
        );
      for (const id of removal.taskIds)
        await connection.runAsync(
          `UPDATE tasks SET project_id = ?, updated_at = ?
          WHERE id = ? AND project_id IS NULL AND updated_at = ?`,
          removal.id,
          now,
          id,
          removal.detachedAt,
        );
    });
  }
  async reorder(ids: readonly number[]): Promise<void> {
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1)
    )
      throw new Error("Некорректный порядок проектов.");
    await inTransaction(this.database, async (connection) => {
      const projects = await connection.getAllAsync<Project>(
        "SELECT id, sort_order AS sortOrder FROM projects WHERE deleted_at IS NULL ORDER BY sort_order, id",
      );
      const selected = new Set(ids);
      const slots = projects.filter((project) => selected.has(project.id));
      if (slots.length !== ids.length)
        throw new Error("Список проектов изменился. Повторите попытку.");
      for (let index = 0; index < ids.length; index++)
        await connection.runAsync(
          "UPDATE projects SET sort_order = ? WHERE id = ?",
          slots[index].sortOrder,
          ids[index],
        );
    });
  }
}
