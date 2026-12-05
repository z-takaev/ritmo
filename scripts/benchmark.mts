import { performance } from "node:perf_hooks";
import { openTestDatabase } from "../tests/sqlite";
import { applyMigrations } from "../src/database/migrations";
import { HabitRepository } from "../src/habits/repository";
import { calculateStatistics, periodFor } from "../src/statistics/model";
import { addDays } from "../src/tasks/dates";
const { native, adapter } = openTestDatabase();
await applyMigrations(adapter);
native.exec("BEGIN");
const insert = native.prepare(
  "INSERT INTO habits (title,created_date,created_at,updated_at) VALUES (?,'2024-01-01','2024-01-01','2024-01-01')",
);
const schedule = native.prepare(
  "INSERT INTO habit_schedules VALUES (?,'0001-01-01','[0,1,2,3,4,5,6]')",
);
const mark = native.prepare(
  "INSERT INTO habit_marks (habit_id, date, completed, updated_at, count) VALUES (?,?,1,'2026-11-29',1)",
);
for (let id = 1; id <= 300; id++) {
  insert.run(`Привычка ${id}`);
  schedule.run(id);
  for (let day = 0; day < 365; day++) mark.run(id, addDays("2024-01-01", day));
}
native.exec("COMMIT");
const repo = new HabitRepository(adapter);
const samples = [];
for (let repeat = 0; repeat < 4; repeat++) {
  const start = performance.now();
  await repo.list();
  samples.push(performance.now() - start);
}
const habits = (await repo.list()).map((h) => ({ ...h, deletedAt: null }));
const tasks = Array.from({ length: 10000 }, (_, id) => ({
  id,
  scheduledDate: "2026-11-29",
  completedAt: "2026-11-29T12:00:00Z",
}));
const stat = [];
for (let repeat = 0; repeat < 4; repeat++) {
  const start = performance.now();
  calculateStatistics(
    { tasks, habits, operations: [] },
    periodFor("2026-11-29", "month"),
    "2026-11-29",
  );
  stat.push(performance.now() - start);
}
console.log(
  JSON.stringify({
    habits: 300,
    marks: 109500,
    tasks: 10000,
    habitLoadMs: samples,
    statisticsMs: stat,
  }),
);
native.close();
