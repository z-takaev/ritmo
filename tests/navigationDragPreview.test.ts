import assert from "node:assert/strict";
import { test } from "node:test";
import { navigationDragPreview } from "../src/settings/navigationOrdering";

const names = ["Tasks", "Habits", "Goals"];
const layouts = {
  Tasks: { y: 0, height: 48 },
  Habits: { y: 48, height: 80 },
  Goals: { y: 128, height: 48 },
};

test("предпросмотр перестановки освобождает точное место для строки с учётом разной высоты", () => {
  const down = navigationDragPreview(names, layouts, "Tasks", 80)!;
  assert.deepEqual(down.order, ["Habits", "Tasks", "Goals"]);
  assert.deepEqual(down.offsets, { Habits: -48, Tasks: 80, Goals: 0 });
  assert.equal(down.placeholderTop, 80);
  assert.equal(down.height, 48);
  const up = navigationDragPreview(names, layouts, "Goals", -128)!;
  assert.deepEqual(up.order, ["Goals", "Tasks", "Habits"]);
  assert.deepEqual(up.offsets, { Goals: -128, Tasks: 48, Habits: 48 });
  assert.equal(up.placeholderTop, 0);
  assert.deepEqual(names, ["Tasks", "Habits", "Goals"]);
  assert.deepEqual(layouts.Habits, { y: 48, height: 80 });
});

test("перетаскивание ограничено списком, возврат на исходное место не сдвигает соседей", () => {
  assert.equal(
    navigationDragPreview(names, layouts, "Tasks", -1000)!.translation,
    0,
  );
  const last = navigationDragPreview(names, layouts, "Tasks", 1000)!;
  assert.equal(last.translation, 128);
  assert.deepEqual(navigationDragPreview(names, layouts, "Habits", 48)!.order, [
    "Tasks",
    "Goals",
    "Habits",
  ]);
  assert.deepEqual(
    navigationDragPreview(names, layouts, "Habits", -48)!.order,
    ["Habits", "Tasks", "Goals"],
  );
  assert.deepEqual(last.order, ["Habits", "Goals", "Tasks"]);
  const restored = navigationDragPreview(names, layouts, "Habits", 0)!;
  assert.deepEqual(restored.order, names);
  assert.deepEqual(restored.offsets, { Tasks: 0, Habits: 0, Goals: 0 });
  assert.equal(navigationDragPreview(names, {}, "Tasks", 100), null);
  assert.equal(navigationDragPreview(names, layouts, "Unknown", 100), null);
});
