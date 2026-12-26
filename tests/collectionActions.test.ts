import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createCollectionActions,
  type CollectionView,
} from "../src/components/collectionActions";

const initial = [{ id: 1 }, { id: 2 }];
type Item = { id: number };
const save = async () => {};

function collection() {
  const views: CollectionView<Item>[] = [];
  const actions = createCollectionActions<Item>((view) => views.push(view));
  return { ...actions, latest: () => views.at(-1) };
}

test("Устаревший ответ и ошибка загрузки не заменяют более свежие данные", async () => {
  const list = collection();
  const slow = Promise.withResolvers<Item[]>();
  const stale = Promise.withResolvers<Item[]>();
  const first = list.reload(() => slow.promise, "Первая");
  const second = list.reload(() => stale.promise, "Вторая");
  await list.reload(async () => initial, "Последняя");
  slow.resolve([]);
  stale.reject(new Error("Устаревший запрос"));
  await Promise.all([first, second]);
  assert.deepEqual(list.latest(), {
    items: initial,
    loading: false,
    error: null,
    busy: false,
  });
});

test("Ошибка оставляет загруженный список, а повторная загрузка снимает ошибку", async () => {
  const list = collection();
  await list.reload(async () => initial, "Ошибка");
  await list.reload(async () => {
    throw new Error();
  }, "Ошибка");
  assert.equal(list.latest()?.error, "Ошибка");
  assert.deepEqual(list.getItems(), initial);
  await list.reload(async () => [], "Ошибка");
  assert.equal(list.latest()?.error, null);
  assert.deepEqual(list.getItems(), []);
});

test("При удалении блокируются другие записи и загрузка, запоздалый ответ не возвращает элемент", async () => {
  const list = collection();
  await list.reload(async () => initial, "Ошибка");
  const read = Promise.withResolvers<Item[]>();
  const write = Promise.withResolvers<void>();
  const pending = list.reload(() => read.promise, "Ошибка");
  const removing = list.remove(1, () => write.promise, save);
  assert.equal(list.latest()?.busy, true);
  assert.deepEqual(list.getItems(), [{ id: 2 }]);
  await assert.rejects(list.runExclusive(save), /Дождитесь/);
  let reads = 0;
  await list.reload(async () => {
    reads++;
    return initial;
  }, "Ошибка");
  assert.equal(reads, 0);
  write.resolve();
  await removing;
  read.resolve(initial);
  await pending;
  assert.deepEqual(list.getItems(), [{ id: 2 }]);
  assert.equal(list.latest()?.busy, false);
});

test("Отмена использует актуальный список, после сбоя восстановления доступна повторная попытка", async () => {
  const list = collection();
  await list.reload(async () => initial, "Ошибка");
  let attempts = 0;
  const restore = await list.remove(1, save, async () => {
    if (++attempts === 1) throw new Error("Сбой записи");
  });
  const updated = [{ id: 2 }, { id: 3 }];
  await list.reload(async () => updated, "Ошибка");
  await assert.rejects(restore(), /Сбой записи/);
  assert.deepEqual(list.getItems(), updated);
  assert.equal(list.latest()?.busy, false);
  await restore();
  assert.deepEqual(list.getItems(), [{ id: 1 }, ...updated]);
});
