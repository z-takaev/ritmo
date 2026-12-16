import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import {
  groupMatrixTasks,
  matrixGroupLabel,
  tasksInMatrixGroup,
} from "../src/matrix/model";
import { TaskRepository } from "../src/tasks/repository";
import { BackupRepository } from "../src/backup/repository";
import { openTestDatabase } from "./sqlite";

test("матрица: задачи без выбора и явный IV показаны вместе, чтение не переписывает данные и монеты", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const tasks = new TaskRepository(db.adapter);
    const backup = new BackupRepository(db.adapter);
    const input = { title: "Без выбора", description: "", scheduledDate: null };
    await tasks.create(input);
    await tasks.create({
      ...input,
      title: "Явный IV",
      matrixQuadrant: "review",
    });
    await tasks.create({ ...input, title: "Важное", matrixQuadrant: "do" });
    await tasks.create({ ...input, title: "Выполненное без выбора" });
    const initial = await tasks.list();
    await tasks.setCompleted(initial[3].id, true);
    const before = await backup.exportData();
    const all = await tasks.list();
    const grouped = groupMatrixTasks(all);
    assert.deepEqual(
      grouped.review.active.map((task) => task.title),
      ["Без выбора", "Явный IV"],
    );
    assert.deepEqual(
      grouped.review.completed.map((task) => task.title),
      ["Выполненное без выбора"],
    );
    assert.deepEqual(
      grouped.do.active.map((task) => task.title),
      ["Важное"],
    );
    assert.deepEqual(grouped.plan.active, []);
    assert.deepEqual(grouped.delegate.active, []);
    assert.equal(
      Object.values(grouped).reduce(
        (sum, group) => sum + group.active.length + group.completed.length,
        0,
      ),
      all.length,
    );
    assert.equal(tasksInMatrixGroup(all, "review").length, 3);
    assert.equal(
      groupMatrixTasks([{ ...all[0], matrixQuadrant: undefined }]).review
        .active[0].id,
      all[0].id,
    );
    assert.equal(matrixGroupLabel(null), "Не срочно и не важно");
    assert.deepEqual(await backup.exportData(), before);
    await backup.restore(before);
    assert.equal(groupMatrixTasks(await tasks.list()).review.active.length, 2);
    assert.equal((await tasks.list())[0].matrixQuadrant, null);
  } finally {
    db.native.close();
  }
});
