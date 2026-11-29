import { inTransaction } from "../database/transaction";
import { difficultyLabels, type Difficulty } from "../tasks/model";
import type { TaskDatabase } from "../tasks/repository";
import {
  balance,
  spend,
  operationColumns,
  validateAmount,
  type CoinOperation,
  type CoinRates,
} from "./ledger";

export class CoinRepository {
  constructor(private readonly database: TaskDatabase) {}
  balance(): Promise<number> {
    return balance(this.database);
  }
  async rates(): Promise<CoinRates> {
    const rows = await this.database.getAllAsync<{
      difficulty: Difficulty;
      amount: number;
    }>("SELECT difficulty, amount FROM coin_rates");
    return Object.fromEntries(
      rows.map((row) => [row.difficulty, row.amount]),
    ) as CoinRates;
  }
  history(): Promise<CoinOperation[]> {
    return this.database.getAllAsync<CoinOperation>(
      `SELECT ${operationColumns} FROM coin_operations ORDER BY id DESC`,
    );
  }
  async setBalance(
    amount: number,
    requestKey: string,
    expectedBalance: number,
  ): Promise<void> {
    validateAmount(amount);
    if (!requestKey.trim())
      throw new Error("Не указан идентификатор изменения.");
    await inTransaction(this.database, async (connection) => {
      const key = `adjustment:${requestKey}`;
      const existing = await connection.getAllAsync<{ amount: number }>(
        "SELECT amount FROM coin_operations WHERE operation_key = ?",
        key,
      );
      const difference = amount - expectedBalance;
      if (!Number.isSafeInteger(difference))
        throw new Error("Изменение превышает допустимый диапазон.");
      if (existing.length) {
        if (existing[0].amount !== difference)
          throw new Error("Идентификатор изменения уже использован.");
        return;
      }
      if ((await balance(connection)) !== expectedBalance)
        throw new Error(
          "Баланс изменился. Обновите значение и повторите сохранение.",
        );
      if (difference === 0) return;
      await connection.runAsync(
        `INSERT INTO coin_operations (operation_key, source_key, source_type, cycle, kind, amount, label, created_at)
         VALUES (?, ?, 'adjustment', 1, 'adjustment', ?, 'Ручное изменение баланса', ?)`,
        key,
        key,
        difference,
        new Date().toISOString(),
      );
    });
  }
  async saveRates(rates: CoinRates): Promise<void> {
    for (const difficulty of Object.keys(difficultyLabels) as Difficulty[])
      validateAmount(rates[difficulty]);
    await inTransaction(this.database, async (transaction) => {
      for (const difficulty of Object.keys(difficultyLabels) as Difficulty[]) {
        await transaction.runAsync(
          "UPDATE coin_rates SET amount = ? WHERE difficulty = ?",
          rates[difficulty],
          difficulty,
        );
      }
    });
  }
  async spend(
    amount: number,
    requestKey: string,
    label: string,
  ): Promise<boolean> {
    return inTransaction(this.database, (transaction) =>
      spend(transaction, amount, requestKey, label),
    );
  }
}
