import type { TaskConnection, TaskDatabase } from '../tasks/repository';

const queues = new WeakMap<TaskDatabase, Promise<void>>();

export function inTransaction<Result>(
  database: TaskDatabase,
  operation: (transaction: TaskConnection) => Promise<Result>,
): Promise<Result> {
  const previous = queues.get(database) ?? Promise.resolve();
  const next = previous.then(async () => {
    let result: Result;
    await database.withExclusiveTransactionAsync(async (transaction) => {
      result = await operation(transaction);
    });
    return result!;
  });
  queues.set(
    database,
    next.then(
      () => undefined,
      () => undefined,
    ),
  );
  return next;
}
