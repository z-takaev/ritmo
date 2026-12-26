import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyTaskList } from "../src/tasks/emptyState";

test("Первая задача, пустой проект и задачи без проекта получают разные подсказки", () => {
  const first = emptyTaskList("all", "all", 0);
  assert.match(first.description, /дату можно выбрать позже/i);
  assert.doesNotMatch(first.description, /фильтр/i);
  assert.match(emptyTaskList(1, "all", 0).title, /начнём проект/);
  assert.match(emptyTaskList(null, "all", 0).title, /без проекта/);
});

test("Пустой результат учитывает фильтр и во всех задачах, и в проекте", () => {
  for (const project of ["all", 1, null] as const) {
    assert.match(emptyTaskList(project, "completed", 3).title, /Завершённых/);
    assert.match(emptyTaskList(project, "overdue", 3).title, /Просроченных/);
    assert.match(emptyTaskList(project, "upcoming", 3).title, /Предстоящих/);
    assert.match(emptyTaskList(project, "undated", 3).title, /без даты/);
  }
});

test("Поиск имеет приоритет и упоминает фильтры только при их выборе", () => {
  const search = emptyTaskList("all", "all", 3, "книга");
  assert.doesNotMatch(search.description, /фильтр/);
  for (const result of [
    emptyTaskList(1, "all", 3, "книга"),
    emptyTaskList(null, "all", 3, "книга"),
    emptyTaskList("all", "completed", 3, "книга"),
  ]) {
    assert.equal(result.title, search.title);
    assert.match(result.description, /фильтр/);
  }
});

test("Пока задач нет, смена фильтра не помогает даже при активном поиске", () => {
  for (const project of ["all", 1, null] as const) {
    const initial = emptyTaskList(project, "all", 0);
    assert.deepEqual(emptyTaskList(project, "completed", 0), initial);
    assert.deepEqual(emptyTaskList(project, "undated", 0, "книга"), initial);
  }
});
