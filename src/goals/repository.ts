import { localDate } from "../tasks/dates";
import { refundSpend, spend } from "../coins/ledger";
import { inTransaction } from "../database/transaction";
import type { TaskConnection, TaskDatabase } from "../tasks/repository";
import { type Goal, type GoalInput, validateGoal } from "./model";

const activePurchase =
  "SELECT operation_id FROM goal_purchases p WHERE p.goal_id = goals.id AND NOT EXISTS (SELECT 1 FROM coin_operations r WHERE r.reverses_id = p.operation_id)";
const columns = `id, type, title, condition, reward, target, progress, price, purchased_at AS purchasedAt, (SELECT COUNT(*) FROM (${activePurchase})) AS purchaseCount, (${activePurchase} ORDER BY operation_id DESC LIMIT 1) AS purchaseOperationId`;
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
    `SELECT ${columns}, ${await repeatableColumn(connection)} AS repeatable, ${(await supportsOrdering(connection)) ? "deadline" : "NULL"} AS deadline FROM goals WHERE id = ? AND deleted_at IS NULL`,
    id,
  );
  if (!goal || (goal.deadline != null && goal.deadline < localDate()))
    throw new Error("Награда недоступна.");
  return { ...goal, repeatable: !!goal.repeatable };
}
async function supportsOrdering(connection: TaskConnection): Promise<boolean> {
  const columns = await connection.getAllAsync<{ name: string }>(
    "PRAGMA table_info(goals)",
  );
  return columns.some((column) => column.name === "sort_order");
}
export class GoalRepository {
  constructor(private readonly database: TaskDatabase) {}
  async list(): Promise<Goal[]> {
    return inTransaction(this.database, async (connection) => {
      const ordered = await supportsOrdering(connection);
      if (ordered) {
        const now = new Date().toISOString();
        await connection.runAsync(
          "UPDATE goals SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL AND deadline < ?",
          now,
          now,
          localDate(),
        );
      }
      const goals = await connection.getAllAsync<Goal>(
        `SELECT ${columns}, ${await repeatableColumn(connection)} AS repeatable, ${ordered ? "deadline" : "NULL"} AS deadline, ${ordered ? "sort_order" : "id"} AS sortOrder FROM goals WHERE deleted_at IS NULL AND type != 'goal' ORDER BY ${ordered ? "sort_order, id" : "id"}`,
      );
      return goals.map((goal) => ({ ...goal, repeatable: !!goal.repeatable }));
    });
  }
  async create(input: GoalInput): Promise<void> {
    if (input.type === "goal")
      throw new Error("Обычные цели больше не поддерживаются.");
    const goal = validateGoal(input);
    const now = new Date().toISOString();
    const hasRepeatable =
      (await repeatableColumn(this.database)) === "repeatable";
    const ordered = await supportsOrdering(this.database);
    await inTransaction(this.database, (connection) =>
      connection.runAsync(
        `INSERT INTO goals (type, title, condition, reward, target, progress, price, created_at, updated_at${hasRepeatable ? ", repeatable" : ""}${ordered ? ", deadline, sort_order" : ""}) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?${hasRepeatable ? ", ?" : ""}${ordered ? ", ?, COALESCE(MAX(sort_order), -1) + 1 FROM goals" : ""}`,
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
        ...(ordered ? [goal.deadline ?? null] : []),
      ),
    );
  }
  async update(id: number, input: GoalInput): Promise<void> {
    const goal = validateGoal(input);
    await inTransaction(this.database, async (connection) => {
      const current = await find(connection, id);
      if (current.purchasedAt && !!goal.repeatable !== !!current.repeatable)
        throw new Error(
          "Сначала отмените покупку, чтобы изменить повторяемость.",
        );
      if (goal.type !== current.type)
        throw new Error("Тип существующей награды нельзя изменить.");
      const hasRepeatable =
        (await repeatableColumn(connection)) === "repeatable";
      const ordered = await supportsOrdering(connection);
      await connection.runAsync(
        `UPDATE goals SET title = ?, condition = ?, reward = ?, target = ?, progress = ?, price = ?, updated_at = ?${hasRepeatable ? ", repeatable = ?" : ""}${ordered ? ", deadline = ?" : ""} WHERE id = ?`,
        goal.title,
        goal.condition,
        goal.reward,
        goal.target,
        goal.progress,
        goal.price,
        new Date().toISOString(),
        ...(hasRepeatable ? [goal.repeatable ? 1 : 0] : []),
        ...(ordered ? [goal.deadline ?? null] : []),
        id,
      );
    });
  }
  // true — только новый переход в выполненное состояние, после фиксации транзакции.
  async setProgress(id: number, progress: number): Promise<boolean> {
    return inTransaction(this.database, async (connection) => {
      const goal = await find(connection, id);
      if (goal.type === "wish") throw new Error("Награда доступна за монеты.");
      validateGoal({ ...goal, progress });
      if (goal.progress === progress) return false;
      await connection.runAsync(
        "UPDATE goals SET progress = ?, updated_at = ? WHERE id = ?",
        progress,
        new Date().toISOString(),
        id,
      );
      return progress === goal.target;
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
        throw new Error("Эта награда не продаётся за монеты.");
      if (goal.purchasedAt && !goal.repeatable) return false;
      if (goal.repeatable && !purchaseKey?.trim())
        throw new Error("Не указан идентификатор покупки.");
      if (goal.price !== expectedPrice)
        throw new Error("Цена изменилась. Откройте покупку заново.");
      const requestKey = purchaseKey?.trim()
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
  async cancelPurchase(id: number, operationId: number): Promise<boolean> {
    return inTransaction(this.database, async (connection) => {
      const goal = await find(connection, id);
      if (goal.type !== "wish" || goal.repeatable)
        throw new Error("Отмена доступна только для разовой награды.");
      const [purchase] = await connection.getAllAsync<{ operationId: number }>(
        "SELECT operation_id AS operationId FROM goal_purchases WHERE goal_id = ? AND operation_id = ?",
        id,
        operationId,
      );
      if (!purchase) throw new Error("Покупка не найдена. Обновите список.");
      if (!(await refundSpend(connection, operationId))) return false;
      await connection.runAsync(
        "UPDATE goals SET purchased_at = NULL, updated_at = ? WHERE id = ?",
        new Date().toISOString(),
        id,
      );
      return true;
    });
  }
  async reorder(ids: readonly number[]): Promise<void> {
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1)
    )
      throw new Error("Некорректный порядок наград.");
    await inTransaction(this.database, async (connection) => {
      const goals = await connection.getAllAsync<{
        id: number;
        sortOrder: number;
      }>(
        "SELECT id, sort_order AS sortOrder FROM goals WHERE deleted_at IS NULL AND type != 'goal' ORDER BY sort_order, id",
      );
      const selected = new Set(ids);
      const slots = goals.filter((goal) => selected.has(goal.id));
      if (slots.length !== ids.length)
        throw new Error("Список наград изменился. Повторите попытку.");
      for (let index = 0; index < ids.length; index++) {
        await connection.runAsync(
          "UPDATE goals SET sort_order = ? WHERE id = ?",
          slots[index].sortOrder,
          ids[index],
        );
      }
    });
  }
  async restore(id: number): Promise<void> {
    await inTransaction(this.database, async (connection) => {
      const [goal] = await connection.getAllAsync<{ deadline: string | null }>(
        "SELECT deadline FROM goals WHERE id = ?",
        id,
      );
      if (!goal || (goal.deadline && goal.deadline < localDate()))
        throw new Error("Срок действия награды истёк. Восстановление недоступно.");
      await connection.runAsync(
        "UPDATE goals SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL",
        new Date().toISOString(),
        id,
      );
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
