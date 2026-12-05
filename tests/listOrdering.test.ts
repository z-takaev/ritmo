import assert from "node:assert/strict";
import { test } from "node:test";
import { moveListItem } from "../src/components/listOrdering";

test("Перенос вверх/вниз сохраняет порядок остальных и исходный массив", () => {
  const items = Object.freeze(["А", "Б", "В", "Г"]);
  assert.deepEqual(moveListItem(items, 0, 2), ["Б", "В", "А", "Г"]);
  assert.deepEqual(moveListItem(items, 3, 1), ["А", "Г", "Б", "В"]);
  assert.deepEqual(items, ["А", "Б", "В", "Г"]);
});
test("Позиция после последней строки, возвращаемая DragList, добавляет в конец", () => {
  assert.deepEqual(moveListItem([1, 2, 3], 0, 3), [2, 3, 1]);
  assert.deepEqual(moveListItem([1, 2, 3], 2, 3), [1, 2, 3]);
});
test("Отпускание в исходной позиции не меняет порядок и не теряет элементы", () => {
  assert.deepEqual(moveListItem([1, 2, 3], 1, 1), [1, 2, 3]);
});
test("Некорректные индексы отклоняются без изменения списка", () => {
  const items = [1, 2, 3];
  for (const [from, to] of [
    [-1, 0],
    [3, 0],
    [0, -1],
    [0, 4],
    [0.5, 1],
  ])
    assert.throws(() => moveListItem(items, from, to), /Некорректная/);
  assert.deepEqual(items, [1, 2, 3]);
});
