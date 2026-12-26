import assert from "node:assert/strict";
import { test } from "node:test";

import { trackShake, type ShakeState } from "../src/newYear/shake";

function shakeCount(...samples: [number, number, number?, number?][]) {
  let state: ShakeState | null = null;
  for (const [time, x, y = 0, z = 0] of samples) {
    state = trackShake(state, { x, y, z }, time);
  }
  return state?.count ?? 0;
}

test("Встряхивание требует двух смен направления и работает по любой оси", () => {
  assert.equal(shakeCount([0, 14], [105, -13], [220, 12]), 3);
  assert.equal(shakeCount([0, 0, -16], [100, 1, 14], [200, 1, -12]), 3);
  assert.equal(shakeCount([0, 0, 0, 12], [120, 0, 0, -17], [250, 0, 0, 14]), 3);
  assert.equal(shakeCount([0, 8, 8], [145, -9, -9], [220, 9, 8]), 3);
});

test("Наклон, одиночный толчок и движение в одном направлении сохраняют снег", () => {
  assert.equal(shakeCount([0, 0], [100, 3], [200, -4], [300, 6]), 0);
  assert.equal(shakeCount([0, 18], [120, -14], [180, 0]), 2);
  assert.equal(shakeCount([0, 11], [120, 18], [240, 20]), 1);
  assert.equal(shakeCount([0, 14], [120, 0, 14], [240, 14]), 1);
});

test("Короткая вибрация и разделённые паузой импульсы не складываются в жест", () => {
  assert.equal(shakeCount([0, 15], [20, -14], [40, 16]), 1);
  assert.equal(shakeCount([0, 15], [140, -14], [600, 13]), 1);
  assert.equal(shakeCount([0, 15], [90, 0], [140, -14], [240, 15]), 3);
});
