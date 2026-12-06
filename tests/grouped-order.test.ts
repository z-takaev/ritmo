import assert from "node:assert/strict";
import { test } from "node:test";
import { moveListItemWithinGroup } from "../src/components/listOrdering";

const items = [
  { id: -1, group: null },
  { id: 1, group: "today" },
  { id: 3, group: "today" },
  { id: -2, group: null },
  { id: 2, group: "other" },
  { id: 4, group: "other" },
];
const groupFor = (item: (typeof items)[number]) => item.group;
const ids = (data: typeof items) => data.map((item) => item.id);

test("Перенос привычки меняет порядок только её группы и не перемещает заголовки", () => {
  const result = moveListItemWithinGroup(items, 2, 1, groupFor);
  assert.deepEqual(ids(result), [-1, 3, 1, -2, 2, 4]);
  assert.deepEqual(ids(items), [-1, 1, 3, -2, 2, 4]);
  assert.equal(result[0], items[0]);
  assert.equal(result[3], items[3]);
});

test("Перенос за границу группы ограничен её краем и не меняет расписание", () => {
  assert.deepEqual(
    ids(moveListItemWithinGroup(items, 1, items.length, groupFor)),
    [-1, 3, 1, -2, 2, 4],
  );
  assert.deepEqual(
    ids(moveListItemWithinGroup(items, 5, 0, groupFor)),
    [-1, 1, 3, -2, 4, 2],
  );
});

test("Заголовки и одиночные элементы группы не переносятся", () => {
  assert.deepEqual(moveListItemWithinGroup(items, 3, 0, groupFor), items);
  const single = items.slice(0, 2);
  assert.deepEqual(moveListItemWithinGroup(single, 1, 0, groupFor), single);
});

test("Сортировка сохраняет скрытые позиции даже у перемежающихся групп", () => {
  const interleaved = [items[1], items[4], items[2], items[5]];
  assert.deepEqual(
    ids(moveListItemWithinGroup(interleaved, 0, 3, groupFor)),
    [3, 2, 1, 4],
  );
});
