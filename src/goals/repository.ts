import { spend } from "../coins/ledger";
import { inTransaction } from "../database/transaction";
import type { TaskConnection, TaskDatabase } from "../tasks/repository";
import { type Goal, type GoalInput, validateGoal } from "./model";

const columns =
  "id, type, title, condition, reward, target, progress, price, purchased_at AS purchasedAt, (SELECT COUNT(*) FROM goal_purchases WHERE goal_id = goals.id) AS purchaseCount";
// Старые схемы также читаются при проверке последовательного обновления базы.
async function repeatableColumn(connection: TaskConnection): Promise<string> {
  const columns = await connection.getAllAsync<{ name: string }>(
    "PRAGMA table_info(goals)",
  );
  return columns.some((column) => column.name === "repeatable")
    ? "repeatable"
    : "0";
}
async function find(connection: TaskConnection, id: number): Promise<Goal> {
  const [goal] = await connection.getAllAsync<Goal>(
    `SELECT ${columns}, ${await repeatableColumn(connection)} AS repeatable FROM goals WHERE id = ? AND deleted_at IS NULL`,
    id,
  );
  if (!goal) throw new Error("Цель недоступна.");
  return { ...goal, repeatable: !!goal.repeatable };
}
export class GoalRepository {
  constructor(private readonly database: TaskDatabase) {}
  async list(): Promise<Goal[]> {
    const goals = await this.database.getAllAsync<Goal>(
      `SELECT ${columns}, ${await repeatableColumn(this.database)} AS repeatable FROM goals WHERE deleted_at IS NULL AND type != 'goal' ORDER BY id`,
    );
    return goals.map((goal) => ({ ...goal, repeatable: !!goal.repeatable }));
  }
  async create(input: GoalInput): Promise<void> {
    if (input.type === "goal")
      throw new Error("Обычные цели больше не поддерживаются.");
    const goal = validateGoal(input);
    const now = new Date().toISOString();
    const hasRepeatable =
      (await repeatableColumn(this.database)) === "repeatable";
    await this.database.runAsync(
      `INSERT INTO goals (type, title, condition, reward, target, progress, price, created_at, updated_at${hasRepeatable ? ", repeatable" : ""}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?${hasRepeatable ? ", ?" : ""})`,
      goal.type,
      goal.title,
      goal.condition,
      goal.reward,
      goal.target,
      goal.progress,
      goal.price,
      now,
      now,
      ...(hasRepeatable ? [goal.repeatable ? 1 : 0] : []),
    );
  }
  async update(id: number, input: GoalInput): Promise<void> {
    const goal = validateGoal(input);
    await inTransaction(this.database, async (connection) => {
      const current = await find(connection, id);
      if (current.purchasedAt && !current.repeatable)
        throw new Error("Купленную награду нельзя изменять.");
      if (goal.type !== current.type)
        throw new Error("Тип существующей цели нельзя изменить.");
      const hasRepeatable =
        (await repeatableColumn(connection)) === "repeatable";
      await connection.runAsync(
        `UPDATE goals SET title = ?, condition = ?, reward = ?, target = ?, progress = ?, price = ?, updated_at = ?${hasRepeatable ? ", repeatable = ?" : ""} WHERE id = ?`,
        goal.title,
        goal.condition,
        goal.reward,
        goal.target,
        goal.progress,
        goal.price,
        new Date().toISOString(),
        ...(hasRepeatable ? [goal.repeatable ? 1 : 0] : []),
        id,
      );
    });
  }
  async setProgress(id: number, progress: number): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      const goal = await find(connection, id);
      if (goal.type === "wish") throw new Error("Награда доступна за монеты.");
      validateGoal({ ...goal, progress });
      await connection.runAsync(
        "UPDATE goals SET progress = ?, updated_at = ? WHERE id = ?",
        progress,
        new Date().toISOString(),
        id,
      );
    });
  }
  async purchase(
    id: number,
    expectedPrice: number,
    purchaseKey?: string,
  ): Promise<boolean> {
    return inTransaction(this.database, async (connection) => {
      const goal = await find(connection, id);
      if (goal.type !== "wish")
        throw new Error("Эта цель не продаётся за монеты.");
      if (goal.purchasedAt && !goal.repeatable) return false;
      if (goal.repeatable && !purchaseKey?.trim())
        throw new Error("Не указан идентификатор покупки.");
      if (goal.price !== expectedPrice)
        throw new Error("Цена изменилась. Откройте покупку заново.");
      const requestKey = goal.repeatable
        ? `goal:${id}:${purchaseKey}`
        : `goal:${id}`;
      const key = `spend:${requestKey}`;
      const now = new Date().toISOString();
      if (!(await spend(connection, goal.price, requestKey, goal.title, id)))
        return false;
      await connection.runAsync(
        "INSERT INTO goal_purchases (goal_id, operation_id) SELECT ?, id FROM coin_operations WHERE operation_key = ?",
        id,
        key,
      );
      await connection.runAsync(
        "UPDATE goals SET purchased_at = ?, updated_at = ? WHERE id = ?",
        now,
        now,
        id,
      );
      return true;
    });
  }
  async remove(id: number): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      await connection.runAsync(
        "UPDATE goals SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
        new Date().toISOString(),
        new Date().toISOString(),
        id,
      );
    });
  }
}
