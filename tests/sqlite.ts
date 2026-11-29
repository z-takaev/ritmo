import { DatabaseSync } from 'node:sqlite';

import type {
  MigrationConnection,
  MigrationDatabase,
} from '../src/database/migrations';
import type { TaskConnection, TaskDatabase } from '../src/tasks/repository';

export function openTestDatabase(filename = ':memory:') {
  const native = new DatabaseSync(filename);
  const connection: MigrationConnection & TaskConnection = {
    async execAsync(sql) {
      native.exec(sql);
    },
    async getFirstAsync<T>(sql: string) {
      return (native.prepare(sql).get() as T | undefined) ?? null;
    },
    async runAsync(sql, ...params) {
      return { changes: Number(native.prepare(sql).run(...params).changes) };
    },
    async getAllAsync<T>(sql: string, ...params: (string | number | null)[]) {
      return native.prepare(sql).all(...params) as T[];
    },
  };
  const adapter: MigrationDatabase & TaskDatabase = {
    ...connection,
    async withExclusiveTransactionAsync(task) {
      native.exec('BEGIN EXCLUSIVE');
      try {
        await task(connection);
        native.exec('COMMIT');
      } catch (error) {
        native.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { native, adapter };
}
