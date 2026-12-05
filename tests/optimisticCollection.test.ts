import assert from "node:assert/strict";
import { test } from "node:test";
import {
  persistCollectionChange,
  restoreInOrder,
  type CollectionState,
} from "../src/components/optimisticCollection";

type Item = { id: number; sortOrder: number; title: string };
const initial: Item[] = [0, 1, 2].map((sortOrder) => ({
  id: sortOrder + 1,
  sortOrder,
  title: `Элемент ${sortOrder + 1}`,
}));
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

test("Удаление меняет список до завершения записи, ошибка возвращает прежние данные и порядок", async () => {
  const state: CollectionState<Item> = { items: [...initial], pending: false };
  const published: Item[][] = [];
  const write = deferred();
  const operation = persistCollectionChange(
    state,
    (items) => published.push(items),
    (items) => items.filter((item) => item.id !== 2),
    () => write.promise,
  );
  assert.deepEqual(
    state.items.map((item) => item.id),
    [1, 3],
  );
  assert.equal(state.pending, true);
  assert.equal(published.length, 1);
  await assert.rejects(
    persistCollectionChange(
      state,
      () => {},
      () => [],
      async () => {},
    ),
    /Дождитесь/,
  );
  write.reject(new Error("Ошибка диска"));
  await assert.rejects(operation, /Ошибка диска/);
  assert.deepEqual(state.items, initial);
  assert.equal(state.pending, false);
  assert.deepEqual(published.at(-1), initial);
});

test("Восстановление отображается до завершения записи, при ошибке элемент снова скрывается", async () => {
  const state: CollectionState<Item> = {
    items: [initial[0], initial[2]],
    pending: false,
  };
  const write = deferred();
  const operation = persistCollectionChange(
    state,
    () => {},
    (items) => restoreInOrder(items, initial[1]),
    () => write.promise,
  );
  assert.deepEqual(state.items, initial);
  write.reject(new Error("Восстановление отклонено"));
  await assert.rejects(operation, /отклонено/);
  assert.deepEqual(
    state.items.map((item) => item.id),
    [1, 3],
  );
  assert.equal(state.pending, false);
});

test("Несколько удалений и восстановления в разном порядке сохраняют исходные позиции без дубликатов", async () => {
  const state: CollectionState<Item> = { items: [...initial], pending: false };
  const save = async () => {};
  for (const id of [1, 2])
    await persistCollectionChange(
      state,
      () => {},
      (items) => items.filter((item) => item.id !== id),
      save,
    );
  for (const item of [initial[1], initial[0], initial[1]])
    await persistCollectionChange(
      state,
      () => {},
      (items) => restoreInOrder(items, item),
      save,
    );
  assert.deepEqual(state.items, initial);
  assert.equal(state.pending, false);
});

test("Восстановление занимает сохранённый слот после перестановки остальных элементов", () => {
  const reordered = [
    { ...initial[2], sortOrder: 0 },
    { ...initial[0], sortOrder: 2 },
  ];
  assert.deepEqual(
    restoreInOrder(reordered, initial[1]).map((item) => item.id),
    [3, 2, 1],
  );
});
