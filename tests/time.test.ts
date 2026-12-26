import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultReminderTime, stepTimePart, validTimePart } from "../src/components/time";

test("Новое напоминание предлагает местное время через час, включая переход через полночь", () => {
  assert.equal(defaultReminderTime(new Date(2026, 11, 31, 23, 5)), "00:05");
  assert.equal(defaultReminderTime(new Date(2026, 6, 1, 8, 41)), "09:41");
});

test("Стрелки циклически переключают часы и минуты", () => {
  assert.equal(stepTimePart("23", 24, 1), "00");
  assert.equal(stepTimePart("00", 24, -1), "23");
  assert.equal(stepTimePart("59", 60, 1), "00");
  assert.equal(stepTimePart("0", 60, -1), "59");
  assert.equal(stepTimePart("8", 60, 1), "09");
});

test("Ввод времени допускает одну или две цифры в пределах поля", () => {
  for (const value of ["", " ", "123", "-1", "1a", "24"]) {
    assert.equal(validTimePart(value, 24), false);
  }
  assert.equal(validTimePart("60", 60), false);
  assert.equal(validTimePart("59", 60), true);
  assert.equal(validTimePart("0", 24), true);
  assert.equal(validTimePart("23", 24), true);
});
