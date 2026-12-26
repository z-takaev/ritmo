import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { tasksByProject } from "../src/projects/model";
import { ProjectRepository } from "../src/projects/repository";
import { filterTaskSearch } from "../src/search/model";
import { filterTasks, sortTasksByDate } from "../src/tasks/model";
import { TaskRepository } from "../src/tasks/repository";
import { openTestDatabase } from "./sqlite";

test("Поиск во всех задачах учитывает проект, статус, порядок дат и все слова в полях задачи", async (t) => {
  const { native, adapter } = openTestDatabase();
  t.after(() => native.close());
  await applyMigrations(adapter);
  await new ProjectRepository(adapter).create({
    title: "Дом",
    color: "#4778D9",
  });
  const tasks = new TaskRepository(adapter);
  const today = "2026-12-26";
  const item = {
    title: "Купить ёлку",
    description: "На ярмарке",
    checklist: [{ id: "one", title: "Гирлянда", completed: false }],
    projectId: 1,
    scheduledDate: today,
  };
  await tasks.create({ ...item, scheduledDate: "2026-12-30" });
  await tasks.create(item);
  await tasks.create({ ...item, projectId: null });
  await tasks.create(item);
  await tasks.setCompleted(4, true);
  const rows = sortTasksByDate(
    filterTasks(
      tasksByProject(await tasks.list(undefined, today), 1),
      "upcoming",
      today,
    ),
  );
  assert.deepEqual(
    filterTaskSearch(rows, "  гирлЯнда   елк ярмарке ").map((row) => row.id),
    [2, 1],
  );
  assert.deepEqual(filterTaskSearch(rows, "ёлка неизвестно"), []);
  assert.equal(filterTaskSearch(rows, "   "), rows);
});
