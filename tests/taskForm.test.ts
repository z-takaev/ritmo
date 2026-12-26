import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRewardOverride } from "../src/coins/rewardOverride";
import { reminderTimestamp } from "../src/reminders/model";
import type { Task } from "../src/tasks/model";
import { scheduleFromRule, scheduleInput } from "../src/tasks/schedule";
import { initialTaskFields, prepareTaskSave } from "../src/tasks/taskForm";

const date = "2026-12-28";
const task: Task = {
  id: 1,
  title: "Зарядка",
  description: "",
  scheduledDate: date,
  completedAt: null,
  createdAt: date,
  updatedAt: date,
  sortOrder: 1,
  difficulty: "low",
  rewardOverride: 0,
  reminderTime: "08:00",
  checklist: [{ id: "1", title: "Разминка", completed: true }],
};

test("Новая задача наследует проект и матрицу, явное отсутствие даты сохраняется", () => {
  const fields = initialTaskFields(undefined, {
    initialDate: null,
    projectId: 7,
    matrixQuadrant: "plan",
  });
  const { input, needsPermission } = prepareTaskSave(fields);
  assert.equal(input.scheduledDate, null);
  assert.equal(input.projectId, 7);
  assert.equal(input.matrixQuadrant, "plan");
  assert.equal(input.rewardOverride, null);
  assert.equal(needsPermission, false);
});

test("Черновик изолирует чеклист, сохранение пропускает пустые строки и сохраняет нулевую награду", () => {
  const fields = initialTaskFields(task);
  fields.checklist[0].title = "Приседания";
  fields.checklist.push({ id: "2", title: " ", completed: false });
  const { input } = prepareTaskSave(fields, task);
  assert.equal(task.checklist?.[0].title, "Разминка");
  assert.deepEqual(input.checklist, [
    { id: "1", title: "Приседания", completed: true },
  ]);
  assert.equal(input.rewardOverride, 0);
  assert.equal(fields.checklist.length, 2);
});

test("Поле награды отличает пустую строку от нуля и отвергает некорректный ввод", () => {
  assert.equal(parseRewardOverride("  "), null);
  assert.equal(parseRewardOverride(" 0 "), 0);
  assert.equal(parseRewardOverride(" 015 "), 15);
  for (const text of ["-1", "1.5", "+5", "1e2"]) {
    assert.throws(() => parseRewardOverride(text), /целым неотрицательным/);
  }
});

test("Проверка времени и запрос разрешения нужны только для нового или перенесённого напоминания", () => {
  const fields = initialTaskFields(task);
  const now = reminderTimestamp(date, "09:00");
  assert.equal(prepareTaskSave(fields, task, now).needsPermission, false);
  assert.throws(() => prepareTaskSave(fields, undefined, now), /будущую/);
  assert.throws(
    () => prepareTaskSave({ ...fields, reminderTime: "09:00" }, task, now),
    /будущую/,
  );
  assert.equal(
    prepareTaskSave({ ...fields, date: "2026-12-29" }, task, now)
      .needsPermission,
    true,
  );
  assert.equal(
    prepareTaskSave({ ...fields, reminderTime: null }, task, now)
      .needsPermission,
    false,
  );
  assert.equal(
    prepareTaskSave(
      { ...fields, reminderTime: "07:00" },
      { ...task, completedAt: date },
      now,
    ).needsPermission,
    false,
  );
});

test("Несколько дат создают независимые задачи, ежедневное расписание создаёт серию", () => {
  const dates = [date, "2026-12-31"];
  const single = scheduleFromRule();
  const multiple = scheduleInput({ ...single, mode: "dates", dates });
  assert.deepEqual(multiple.dates, dates);
  assert.equal(multiple.repeat, undefined);
  const daily = scheduleInput({ ...single, mode: "daily", end: dates[1] });
  assert.deepEqual(daily.repeat, {
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    endDate: dates[1],
  });
  assert.equal(daily.changeRule, undefined);
});

test("Редактирование серии различает прежнее правило, изменение расписания и отмену повторов", () => {
  const series = {
    ...task,
    seriesId: 3,
    seriesRule: { weekdays: [3, 1], endDate: null },
  };
  const { schedule } = initialTaskFields(series);
  const unchanged = scheduleInput({ ...schedule, days: [1, 3] }, series);
  assert.equal(unchanged.changeRule, undefined);
  assert.equal(unchanged.repeat, undefined);
  assert.deepEqual(
    scheduleInput({ ...schedule, days: [5, 1] }, series).changeRule,
    { weekdays: [1, 5], endDate: null },
  );
  assert.equal(scheduleInput(scheduleFromRule(), series).changeRule, null);
  assert.equal(
    scheduleInput(scheduleFromRule(), { ...series, completedAt: date })
      .changeRule,
    undefined,
  );
});
