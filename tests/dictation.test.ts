import assert from "node:assert/strict";
import test from "node:test";
import { DictationDraft, withDictation } from "../src/speech/model";

test("уточнение диктовки заменяет гипотезу, сохраняя исходный текст", () => {
  const draft = new DictationDraft();
  draft.begin("first", "title", "Купить");
  assert.deepEqual(draft.accept("first", "мало"), {
    field: "title",
    text: "Купить мало",
  });
  assert.deepEqual(draft.accept("first", "молоко и хлеб"), {
    field: "title",
    text: "Купить молоко и хлеб",
  });
  assert.deepEqual(draft.accept("first", "молоко и хлеб"), {
    field: "title",
    text: "Купить молоко и хлеб",
  });
});

test("запоздавший результат не попадает в другое поле или новую диктовку", () => {
  const draft = new DictationDraft();
  draft.begin("title-session", "title", "Задача");
  draft.begin("description-session", "description", "Детали\n");
  assert.equal(draft.accept("title-session", "чужой текст"), null);
  assert.deepEqual(draft.accept("description-session", "Позвонить Анне."), {
    field: "description",
    text: "Детали\nПозвонить Анне.",
  });
  draft.clear();
  assert.equal(draft.accept("description-session", "поздний результат"), null);
});

test("тишина не меняет поле, русский текст и переносы сохраняются", () => {
  assert.equal(withDictation("Купить молоко  ", "  "), "Купить молоко  ");
  assert.equal(
    withDictation("", " Завтра купить молоко. "),
    "Завтра купить молоко.",
  );
  assert.equal(
    withDictation("Проверить:\n", "пять пунктов"),
    "Проверить:\nпять пунктов",
  );
});
