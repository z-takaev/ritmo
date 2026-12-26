import assert from "node:assert/strict";
import test from "node:test";
import { duration, introduction, sceneFrame } from "../src/help/lessons";
import { exampleData } from "../src/help/exampleData";
import { dayRewards } from "../src/coins/dayRewards";
import { guides } from "../src/help/guides";
import { isCompletedGoal } from "../src/goals/model";
import { calculateStatistics, periodFor } from "../src/statistics/model";

test("Уроки знакомства имеют последовательные статичные шаги", () => {
  for (const lesson of introduction) {
    assert.ok(duration(lesson) >= 2000);
    lesson.steps.forEach((time, index) => {
      assert.ok(time > (lesson.steps[index - 1] ?? 0));
    });
  }
});

const today = "2026-01-03";
const [create, challenge, reward, complete, buy, profile] = introduction;

test("При первом запуске знакомство показывает план и награду", () => {
  assert.equal(guides.intro.lessons, introduction);
  assert.deepEqual(
    introduction.map((item) => item.id),
    ["create", "challenge", "reward", "complete", "buy", "profile"],
  );
  for (const lesson of introduction) {
    assert.doesNotMatch(lesson.title + lesson.description, /привыч|достижени/i);
    const frame = sceneFrame(lesson, duration(lesson));
    assert.equal(frame.showForm, false);
    assert.deepEqual(exampleData(today, frame).habits, []);
  }
});

test("Пример создания проходит от пустого дня через ввод к трём задачам", () => {
  assert.deepEqual(
    create.steps.map((time) => sceneFrame(create, time).taskCount),
    [0, 0, 1, 2, 3],
  );
  const input = sceneFrame(create, create.steps[1]);
  assert.equal(input.showForm, true);
  assert.equal(input.title, "Прочитать 20 страниц");
  const { tasks } = exampleData(today, sceneFrame(create, duration(create)));
  assert.deepEqual(
    tasks.map((task) => task.title),
    [input.title, "Разобрать документы", "Сделать уборку"],
  );
  assert.deepEqual(tasks, exampleData(today, sceneFrame(challenge, 0)).tasks);
});

test("Выбор высокой сложности меняет награду за уборку", () => {
  const picker = sceneFrame(challenge, challenge.steps[2]);
  assert.equal(picker.showForm, true);
  assert.equal(picker.title, "Сделать уборку");
  assert.equal(picker.picker, "difficulty");
  assert.equal(picker.difficulty, "medium");
  assert.equal(sceneFrame(challenge, challenge.steps[3]).difficulty, "high");
  const { tasks } = exampleData(
    today,
    sceneFrame(challenge, duration(challenge)),
  );
  assert.deepEqual(
    tasks.map((task) => task.difficulty),
    ["low", "medium", "high"],
  );
});

test("До выполнения плана создаётся одна награда за 35 монет", () => {
  const form = sceneFrame(reward, reward.steps[1]);
  assert.equal(form.showForm, true);
  assert.equal(form.title, "Поход в кино");
  assert.equal(form.price, "35");
  assert.equal(form.balance, 0);
  assert.deepEqual(exampleData(today, form).goals, []);
  const { goals } = exampleData(today, sceneFrame(reward, duration(reward)));
  assert.equal(goals.length, 1);
  assert.equal(goals[0].title, form.title);
  assert.equal(goals[0].type, "wish");
  assert.equal(goals[0].price, 35);
  assert.equal(isCompletedGoal(goals[0]), false);
});

test("Выполнение плана по шагам увеличивает баланс и прогресс до 100%", () => {
  for (const [index, time] of complete.steps.entries()) {
    const frame = sceneFrame(complete, time);
    const { tasks, history } = exampleData(today, frame);
    const progress = dayRewards(
      "Tasks",
      today,
      tasks,
      [],
      { low: 5, medium: 10, high: 20 },
      history,
    );
    assert.equal(frame.balance, [0, 5, 15, 35][index]);
    assert.equal(progress.earned, frame.balance);
    assert.equal(progress.available, 35);
    assert.equal(progress.percent, [0, 33, 67, 100][index]);
  }
});

test("Покупка списывает всю сумму один раз, повтор восстанавливает баланс", () => {
  for (let time = 0; time <= duration(buy); time += 50) {
    const frame = sceneFrame(buy, time);
    assert.equal(frame.section, "Goals");
    const { goals, history } = exampleData(today, frame);
    assert.equal(isCompletedGoal(goals[0]), frame.purchased);
    assert.equal(
      history.reduce((sum, op) => sum + op.amount, 0),
      frame.balance,
    );
    assert.equal(history.length, frame.purchased ? 4 : 3);
  }
  assert.equal(sceneFrame(buy, duration(buy)).balance, 0);
  assert.equal(sceneFrame(buy, 0).balance, 35);
  assert.equal(sceneFrame(buy, 0).purchased, false);
  assert.equal(sceneFrame(profile, 0).purchased, true);
});

test("Между примерами сохраняется весь план и история монет", () => {
  introduction.slice(1).forEach((lesson, index) => {
    const previous = introduction[index];
    const end = sceneFrame(previous, duration(previous));
    const start = sceneFrame(lesson, 0);
    assert.deepEqual(exampleData(today, start), exampleData(today, end));
    assert.equal(start.balance, end.balance);
  });
  const { tasks, history } = exampleData(today, sceneFrame(profile, 0));
  for (const kind of ["week", "month"] as const) {
    const stats = calculateStatistics(
      { tasks, habits: [], operations: history },
      periodFor(today, kind),
      today,
    );
    assert.equal(stats.taskCompletions, 3);
  }
});

test("Профиль переключается с недели на месяц и обратно в обоих режимах", () => {
  const profile = introduction[5];
  for (const times of [[1500, 3600, 5900], profile.steps.slice(1)]) {
    const frames = times.map((time) => sceneFrame(profile, time));
    assert.ok(frames.every((frame) => frame.section === "Profile"));
    assert.deepEqual(
      frames.map((frame) => frame.period),
      ["week", "month", "week"],
    );
  }
});
