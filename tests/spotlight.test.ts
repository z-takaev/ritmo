import assert from "node:assert/strict";
import { test } from "node:test";
import {
  spotlightFrame,
  spotlightPath,
  tooltipPlacement,
  spotlightBounds,
  spotlightBackdropAreas,
} from "../src/components/spotlightLayout";

test("тур: две независимые подсветки сохраняют резкость кнопки и вкладки, карточка не перекрывает их", () => {
  const viewport = { x: 16, y: 32, width: 288, height: 756 };
  const frames = [
    { x: 240, y: 620, width: 72, height: 72, radius: 16 },
    { x: 20, y: 720, width: 70, height: 68, radius: 16 },
  ];
  const areas = spotlightBackdropAreas(320, 820, frames);
  for (const area of areas)
    for (const frame of frames)
      assert.ok(
        area.x + area.width <= frame.x ||
          area.x >= frame.x + frame.width ||
          area.y + area.height <= frame.y ||
          area.y >= frame.y + frame.height,
      );
  assert.equal(
    areas.reduce((sum, area) => sum + area.width * area.height, 0),
    320 * 820 - 72 * 72 - 70 * 68,
  );
  const bounds = spotlightBounds(frames)!;
  const card = tooltipPlacement(bounds, viewport, 240);
  assert.ok(card.y + 240 <= bounds.y);
  assert.equal((spotlightPath(320, 820, frames).match(/M/g) ?? []).length, 3);
});

test("тур: подсветка ограничена видимой областью, для большой сетки остаётся место пояснению", () => {
  const viewport = { x: 16, y: 32, width: 288, height: 560 };
  assert.equal(
    spotlightFrame({ x: 400, y: 80, width: 60, height: 60 }, viewport),
    null,
  );
  assert.equal(
    spotlightFrame({ x: 20, y: -100, width: 60, height: 60 }, viewport),
    null,
  );
  assert.equal(
    spotlightFrame({ x: NaN, y: 0, width: 60, height: 60 }, viewport),
    null,
  );
  const frame = spotlightFrame(
    { x: 0, y: 80, width: 320, height: 700 },
    viewport,
  )!;
  assert.ok(frame);
  assert.equal(frame.x, viewport.x);
  assert.equal(frame.width, viewport.width);
  assert.ok(frame.height <= viewport.height * 0.38);
  assert.ok(frame.y + frame.height <= viewport.y + viewport.height);
  const path = spotlightPath(320, 640, frame);
  assert.ok(path.startsWith("M0 0H320V640H0Z M"));
  assert.ok(!/NaN|Infinity/.test(path));
  assert.equal(spotlightPath(320, 640, null), "M0 0H320V640H0Z");
});

test("тур: подсказка не перекрывает подсветку и не выходит за safe area на узких экранах и при крупном тексте", () => {
  for (const width of [320, 360, 412, 640]) {
    for (const height of [400, 480, 640, 820]) {
      const viewport = { x: 16, y: 32, width: width - 32, height: height - 64 };
      for (const target of [
        { x: width - 76, y: height - 140, width: 60, height: 60 },
        { x: width - 110, y: 36, width: 94, height: 48 },
        { x: 24, y: 150, width: 48, height: 48 },
        { x: 0, y: 110, width, height: 600 },
      ]) {
        const frame = spotlightFrame(target, viewport)!;
        for (const cardHeight of [140, 260, 420, 850]) {
          const card = tooltipPlacement(frame, viewport, cardHeight);
          const visibleHeight = Math.min(cardHeight, card.maxHeight);
          assert.ok(card.x >= viewport.x);
          assert.ok(card.x + card.width <= viewport.x + viewport.width);
          assert.ok(card.y >= viewport.y);
          assert.ok(
            card.y + visibleHeight <= viewport.y + viewport.height + 0.01,
          );
          assert.ok(
            card.y + visibleHeight <= frame.y ||
              card.y >= frame.y + frame.height,
          );
          assert.ok(card.maxHeight >= 48);
        }
      }
    }
  }
});
