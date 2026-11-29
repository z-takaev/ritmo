import assert from "node:assert/strict";
import { test } from "node:test";

import { applyMigrations } from "../src/database/migrations";
import { createTaskDraft, type Difficulty } from "../src/tasks/model";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

test("Новая задача по умолчанию на сегодня со средним уровнем; редактирование сохраняет отсутствие даты и старое описание", async () => {
  assert.deepEqual(createTaskDraft(undefined, "2026-11-29"), {
    title: "",
    description: "",
    scheduledDate: "2026-11-29",

    difficulty: "medium",
  });
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    await repository.create({
      title: "Старая задача",
      description: "Сохранить",
      scheduledDate: null,

      difficulty: "low",
    });
    const task = (await repository.list())[0];
    native
      .prepare("UPDATE tasks SET priority = 'high' WHERE id = ?")
      .run(task.id);
    assert.equal(Object.hasOwn(task, "priority"), false);
    const draft = createTaskDraft(task, "2026-11-29");
    assert.equal(draft.scheduledDate, null);
    assert.equal(draft.description, "Сохранить");
    assert.equal(draft.difficulty, "low");
    assert.equal(Object.hasOwn(draft, "priority"), false);
    await repository.update(task.id, { ...draft, title: "Новое название" });
    assert.equal((await repository.list())[0].description, "Сохранить");
    assert.equal(
      native.prepare("SELECT priority FROM tasks WHERE id = ?").get(task.id)
        ?.priority,
      "high",
    );
  } finally {
    native.close();
  }
});

test("Три уровня сложности сохраняются, изменение уровня не отменяет выполнение и порядок", async () => {
  const { native, adapter } = openTestDatabase();
  try {
    await applyMigrations(adapter);
    const repository = new TaskRepository(adapter);
    const input = {
      title: "Задача",
      description: "",
      scheduledDate: "2026-11-29",
    };
    await repository.create(input);
    const original = (await repository.list())[0];
    assert.equal(original.difficulty, "medium");
    await repository.setCompleted(original.id, true);
    const timestamp = (await repository.list())[0].completedAt;
    for (const difficulty of ["low", "medium", "high"] as const) {
      await repository.update(original.id, { ...input, difficulty });
      const restored = (await repository.list())[0];
      assert.equal(restored.difficulty, difficulty);
      assert.equal(restored.completedAt, timestamp);
      assert.equal(restored.sortOrder, original.sortOrder);
    }
    await assert.rejects(
      repository.create({ ...input, difficulty: "extreme" as Difficulty }),
      /сложность/,
    );
    assert.equal((await repository.list()).length, 1);
  } finally {
    native.close();
  }
});
