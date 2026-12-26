import type { Difficulty } from "../tasks/model";
import type { TaskConnection } from "../tasks/repository";

export type CoinRates = Record<Difficulty, number>;
export type CoinSource = {
  type: "task" | "habit";
  id: number;
  date?: string;
  label: string;
};
export type CoinOperation = {
  id: number;
  operationKey: string;
  sourceKey: string;
  sourceType: "task" | "habit" | "spend" | "adjustment";
  sourceId: number | null;
  sourceDate: string | null;
  cycle: number;
  kind: "earn" | "reversal" | "spend" | "adjustment" | "refund";
  amount: number;
  label: string;
  createdAt: string;
  reversesId: number | null;
};
export const operationColumns = `id, operation_key AS operationKey, source_key AS sourceKey, source_type AS sourceType,
  source_id AS sourceId, source_date AS sourceDate, cycle, kind, amount, label, created_at AS createdAt, reverses_id AS reversesId`;
export function sourceKey(source: CoinSource): string {
  return `${source.type}:${source.id}${source.date ? `:${source.date}` : ""}`;
}
export function validateAmount(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error(
      "Количество монет должно быть целым неотрицательным числом.",
    );
}
export async function balance(connection: TaskConnection): Promise<number> {
  const rows = await connection.getAllAsync<{ balance: number }>(
    "SELECT COALESCE(SUM(amount), 0) AS balance FROM coin_operations",
  );
  if (!Number.isSafeInteger(rows[0].balance))
    throw new Error("Баланс превышает допустимый диапазон.");
  return rows[0].balance;
}
async function checkBalance(
  connection: TaskConnection,
  amount: number,
): Promise<void> {
  if (!Number.isSafeInteger((await balance(connection)) + amount))
    throw new Error("Баланс превышает допустимый диапазон.");
}
async function activeCredit(
  connection: TaskConnection,
  key: string,
): Promise<CoinOperation | undefined> {
  const rows = await connection.getAllAsync<CoinOperation>(
    `SELECT ${operationColumns} FROM coin_operations AS credit
    WHERE source_key = ? AND kind = 'earn' AND NOT EXISTS (SELECT 1 FROM coin_operations AS reversal WHERE reversal.reverses_id = credit.id)
    ORDER BY id DESC LIMIT 1`,
    key,
  );
  return rows[0];
}
export async function award(
  connection: TaskConnection,
  source: CoinSource,
  difficulty: Difficulty,
  override: number | null,
  repeatable = false,
): Promise<number> {
  const key = sourceKey(source);
  if (!repeatable && (await activeCredit(connection, key))) return 0;
  const rates = await connection.getAllAsync<{ amount: number }>(
    "SELECT amount FROM coin_rates WHERE difficulty = ?",
    difficulty,
  );
  if (!rates.length) throw new Error("Тариф сложности не найден.");
  const amount = override ?? rates[0].amount;
  validateAmount(amount);
  await checkBalance(connection, amount);
  const cycles = await connection.getAllAsync<{ next: number }>(
    "SELECT COALESCE(MAX(cycle), 0) + 1 AS next FROM coin_operations WHERE source_key = ?",
    key,
  );
  const cycle = cycles[0].next;
  await connection.runAsync(
    `INSERT INTO coin_operations
    (operation_key, source_key, source_type, source_id, source_date, cycle, kind, amount, label, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'earn', ?, ?, ?)`,
    `${key}:${cycle}:earn`,
    key,
    source.type,
    source.id,
    source.date ?? null,
    cycle,
    amount,
    source.label,
    new Date().toISOString(),
  );
  return amount;
}
export async function reverse(
  connection: TaskConnection,
  source: CoinSource,
): Promise<void> {
  const credit = await activeCredit(connection, sourceKey(source));
  if (!credit) return; // Выполнения до появления монет не имели начисления.
  await checkBalance(connection, -credit.amount);
  await connection.runAsync(
    `INSERT INTO coin_operations
    (operation_key, source_key, source_type, source_id, source_date, cycle, kind, amount, label, created_at, reverses_id)
    VALUES (?, ?, ?, ?, ?, ?, 'reversal', ?, ?, ?, ?)`,
    `reverse:${credit.id}`,
    credit.sourceKey,
    credit.sourceType,
    credit.sourceId,
    credit.sourceDate,
    credit.cycle,
    -credit.amount,
    credit.label,
    new Date().toISOString(),
    credit.id,
  );
}

// Вызывается внутри общей транзакции покупки и журнала.
export async function spend(
  connection: TaskConnection,
  amount: number,
  requestKey: string,
  label: string,
  sourceId: number | null = null,
): Promise<boolean> {
  validateAmount(amount);
  if (!amount || !requestKey.trim() || !label.trim())
    throw new Error("Укажите сумму и идентификатор покупки.");
  const key = `spend:${requestKey}`;
  const existing = await connection.getAllAsync<{
    amount: number;
    label: string;
    sourceId: number | null;
  }>(
    "SELECT amount, label, source_id AS sourceId FROM coin_operations WHERE operation_key = ?",
    key,
  );
  if (existing.length) {
    if (
      existing[0].amount !== -amount ||
      existing[0].label !== label ||
      existing[0].sourceId !== sourceId
    )
      throw new Error("Идентификатор покупки уже использован.");
    return false;
  }
  if ((await balance(connection)) < amount)
    throw new Error("Недостаточно монет.");
  await connection.runAsync(
    `INSERT INTO coin_operations (operation_key, source_key, source_type, source_id, cycle, kind, amount, label, created_at)
    VALUES (?, ?, 'spend', ?, 1, 'spend', ?, ?, ?)`,
    key,
    key,
    sourceId,
    -amount,
    label,
    new Date().toISOString(),
  );
  return true;
}

// Вызывается внутри транзакции отмены покупки. Возвращаем именно исходную сумму.
export async function refundSpend(
  connection: TaskConnection,
  operationId: number,
): Promise<boolean> {
  const [original] = await connection.getAllAsync<CoinOperation>(
    `SELECT ${operationColumns} FROM coin_operations WHERE id = ? AND kind = 'spend'`,
    operationId,
  );
  if (!original) throw new Error("Покупка не найдена.");
  const [existing] = await connection.getAllAsync<{ id: number }>(
    "SELECT id FROM coin_operations WHERE reverses_id = ?",
    operationId,
  );
  if (existing) return false;
  await checkBalance(connection, -original.amount);
  await connection.runAsync(
    `INSERT INTO coin_operations (operation_key, source_key, source_type, source_id, source_date, cycle, kind, amount, label, created_at, reverses_id)
    VALUES (?, ?, 'spend', ?, ?, ?, 'refund', ?, ?, ?, ?)`,
    `refund:${original.id}`,
    original.sourceKey,
    original.sourceId,
    original.sourceDate,
    original.cycle,
    -original.amount,
    original.label,
    new Date().toISOString(),
    original.id,
  );
  return true;
}
