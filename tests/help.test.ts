import assert from "node:assert/strict";
import test from "node:test";
import { duration, introduction, sceneFrame } from "../src/help/lessons";
import { exampleData } from "../src/help/exampleData";
import { dayRewards } from "../src/coins/dayRewards";
import { habitStats } from "../src/habits/model";
import { isCompletedGoal } from "../src/goals/model";
import { levelProgress } from "../src/statistics/experience";

test("Каждый урок укладывается в 2–10 секунд и имеет последовательные статичные шаги", () => {
  for (const lesson of introduction) {
    assert.ok(duration(lesson) >= 2000 && duration(lesson) <= 10000);
    lesson.steps.forEach((time, index) => {
      assert.ok(time > (lesson.steps[index - 1] ?? 0));
    });
  }
});

test("Пример создания проходит от пустого дня через ввод к новой задаче", () => {
  const [start, input, end] = introduction[0].steps;
  assert.equal(sceneFrame(introduction[0], start).showTask, false);
  assert.equal(sceneFrame(introduction[0], input).showForm, true);
  assert.equal(
    sceneFrame(introduction[0], input).title,
    "Прочитать 20 страниц",
  );
  assert.equal(sceneFrame(introduction[0], end).showForm, false);
  assert.equal(sceneFrame(introduction[0], end).showTask, true);
});

test("Каждое выполнение даёт 10 монет без дополнительной награды за серию", () => {
  const [, complete, habit] = introduction;
  assert.equal(sceneFrame(complete, 0).balance, 0);
  assert.equal(sceneFrame(complete, duration(complete)).balance, 10);
  const counts = new Set<number>();
  for (let time = 4100; time <= duration(habit); time += 50) {
    const frame = sceneFrame(habit, time);
    counts.add(frame.days);
    assert.equal(frame.balance, 10 + frame.days * 10);
  }
  assert.deepEqual([...counts], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("Форма показывает цель с наградой и вариант за монеты", () => {
  const reward = introduction[3];
  const conditional = sceneFrame(reward, reward.steps[1]);
  assert.equal(conditional.showForm, true);
  assert.equal(conditional.wish, false);
  assert.equal(conditional.title, "Прочитать книгу");
  assert.equal(conditional.reward, "Любимый десерт");
  const firstSave = sceneFrame(reward, reward.steps[2]);
  assert.equal(firstSave.showForm, false);
  const firstGoals = exampleData("2026-01-03", firstSave).goals;
  assert.deepEqual(
    firstGoals.map((goal) => goal.type),
    ["reward"],
  );
  assert.equal(firstGoals[0].reward, conditional.reward);
  const wish = sceneFrame(reward, reward.steps[4]);
  assert.equal(wish.showForm, true);
  assert.equal(wish.wish, true);
  assert.equal(wish.title, "Поход в кино");
  assert.equal(wish.price, "100");
});

test("Покупка и профиль — отдельные примеры, повтор восстанавливает баланс", () => {
  assert.deepEqual(
    introduction.map((item) => item.id),
    ["create", "complete", "habit", "reward", "buy", "profile"],
  );
  const buy = introduction[4];
  for (let time = 0; time <= duration(buy); time += 50)
    assert.equal(sceneFrame(buy, time).section, "Goals");
  assert.equal(sceneFrame(buy, duration(buy)).balance, 0);
  assert.equal(sceneFrame(buy, 0).balance, 100);
  assert.equal(sceneFrame(buy, 0).purchased, false);
  const profile = introduction[5];
  assert.equal(sceneFrame(profile, 0).purchased, true);
  assert.equal(sceneFrame(profile, 0).section, "Profile");
  assert.equal(sceneFrame(profile, profile.steps[0]).period, "week");
  assert.equal(sceneFrame(profile, duration(profile)).section, "Profile");
});

test("Кадры знакомства передают экранам согласованные задачи, серии, награды и опыт", () => {
  const today = "2026-01-03";
  const frames = introduction.map((lesson) =>
    sceneFrame(lesson, duration(lesson)),
  );
  assert.deepEqual(
    frames.map((frame) => frame.balance),
    [0, 10, 100, 100, 0, 0],
  );
  const data = frames.map((frame) => exampleData(today, frame));
  const { tasks, history } = data[1];
  const progress = dayRewards(
    "Tasks",
    today,
    tasks,
    [],
    { low: 5, medium: 10, high: 20 },
    history,
  );
  assert.equal(progress.earned, 10);
  assert.equal(progress.percent, 100);
  assert.equal(habitStats(data[2].habits[0], today).current, 9);
  assert.equal(isCompletedGoal(data[3].goals[0]), false);
  assert.deepEqual(
    data[3].goals.map((goal) => goal.title),
    ["Прочитать книгу", "Поход в кино"],
  );
  assert.deepEqual(
    data[3].goals.map((goal) => goal.type),
    ["reward", "wish"],
  );
  assert.equal(isCompletedGoal(data[4].goals[0]), false);
  assert.equal(isCompletedGoal(data[4].goals[1]), true);
  assert.equal(frames[5].section, "Profile");
  assert.equal(levelProgress(data[5].history.length * 10).level, 2);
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
test("В форме и списке привычек показывается утренняя зарядка", () => {
  const habit = introduction[2];
  const form = sceneFrame(habit, habit.steps[1]);
  assert.equal(form.title, "Утренняя зарядка");
  assert.equal(
    exampleData("2026-01-03", sceneFrame(habit, duration(habit))).habits[0]
      .title,
    form.title,
  );
});
