import assert from "node:assert/strict";
import test from "node:test";
import {
  guideIds,
  extraExamples,
  guides,
  startPage,
  summary,
  type GuideExample,
} from "../src/help/guides";
import { isCompletedGoal } from "../src/goals/model";
import { duration } from "../src/help/lessons";
import {
  guideFrame,
  matrixHighlight,
  swipeFrame,
} from "../src/help/guideFrame";
import { calendarTasksByDate } from "../src/tasks/calendar";
import { tasksByProject } from "../src/projects/model";

const today = "2024-12-31";
const frame = (id: GuideExample["id"], time: number) =>
  guideFrame(id, time, today);

test("В справке все шесть тем, шаги во вступлении есть только в знакомстве", () => {
  assert.deepEqual(
    guideIds.map((id) => guides[id].title),
    [
      "Знакомство с Ritmo",
      "Планирование дел",
      "Монеты и награды",
      "Привычки",
      "Проекты",
      "Матрица Эйзенхауэра",
    ],
  );
  assert.equal(guides.intro.overview.length, 3);
  for (const id of guideIds.slice(1)) assert.equal(guides[id].overview, null);
});

test("В шести гайдах 36 разных примеров с последовательными шагами", () => {
  assert.deepEqual(guideIds, [
    "intro",
    "planning",
    "coins",
    "habits",
    "projects",
    "matrix",
  ]);
  assert.deepEqual(
    guideIds.map((id) => guides[id].lessons.length),
    [6, 7, 6, 6, 5, 6],
  );
  const ids = new Set<string>();
  for (const guide of guideIds) {
    for (const lesson of guides[guide].lessons) {
      assert.ok(!ids.has(lesson.id));
      ids.add(lesson.id);
      assert.ok(duration(lesson) >= 2000);
      lesson.steps.forEach((time, index) => {
        assert.ok(time > (lesson.steps[index - 1] ?? 0));
      });
      if ("cues" in lesson)
        assert.equal(frame(lesson.id, duration(lesson)).form, null);
    }
  }
  assert.equal(ids.size, 36);
});

test("Планирование сохраняет выбранные даты при смене года, напоминание и шаги", () => {
  assert.equal(frame("calendar", 6200).tasks[0].scheduledDate, "2025-01-18");
  assert.deepEqual(
    frame("dates", 7600).tasks.map((task) => task.scheduledDate),
    ["2025-01-08", "2025-01-15", "2025-01-22"],
  );
  assert.equal(frame("weekly", 1950).taskDraft.picker, "repeat");
  assert.deepEqual(frame("weekly", 6000).taskDraft.schedule?.days, [1, 3, 5]);
  const task = frame("taskOptions", duration(guides.planning.lessons[2]))
    .tasks[0];
  assert.equal(task.reminderTime, "18:30");
  assert.deepEqual(
    task.checklist?.map((item) => item.title),
    ["Паспорт", "Зарядка"],
  );
});

test("Перенос сохраняет время, сортировка меняет порядок, восстановление возвращает задачу", () => {
  const moved = frame("move", 4000);
  assert.equal(moved.tasks[0].scheduledDate, "2025-01-01");
  assert.equal(
    moved.tasks[0].reminderTime,
    frame("move", 0).tasks[0].reminderTime,
  );
  assert.equal(moved.filter.project, "all");
  assert.deepEqual(frame("sort", 4500).tasks, frame("sort", 0).tasks.reverse());
  assert.equal(frame("restore", 4000).showUndo, true);
  assert.equal(frame("restore", 4000).tasks.length, 0);
  assert.deepEqual(frame("restore", 6100).tasks, frame("restore", 0).tasks);
  assert.equal(
    frame("voice", duration(guides.planning.lessons[1])).tasks[0].title,
    "Купить хлеб",
  );
});

test("Повторные отметки и покупки меняют учебный баланс за каждое действие", () => {
  assert.deepEqual(
    [3000, 4500, 6000, 7400].map((t) => frame("habitMarks", t).balance),
    [0, 10, 20, 10],
  );
  assert.deepEqual(
    [7800, 9900, 11800].map((t) => frame("coinReward", t).balance),
    [70, 40, 10],
  );
  assert.equal(frame("coinReward", 11800).goals[0].purchaseCount, 2);
  assert.equal(frame("custom", 5900).tasks[0].rewardOverride, 35);
  const monday = guideFrame("history", 7000, "2025-01-06");
  assert.equal(monday.habitDate, "2025-01-05");
  assert.ok(monday.habits[0].marks.every((mark) => mark.completed));
});

test("Фильтр проекта скрывает постороннюю задачу, перенос в матрице сохраняет дату", () => {
  const selected = frame("projectFilter", 3000);
  assert.equal(
    tasksByProject(selected.tasks, selected.filter.project).length,
    2,
  );
  assert.equal(frame("projectFilter", 6000).filter.project, "all");
  assert.equal(frame("projectTask", 5000).tasks[0].projectId, 1);
  assert.deepEqual(frame("matrixDrag", 4500).tasks[0], {
    ...frame("matrixDrag", 0).tasks[0],
    matrixQuadrant: "do",
  });
});

test("Время гайда округляется до ближайших пяти секунд после суммирования", () => {
  assert.equal(summary(guides.planning.lessons), "7 примеров · около 65 сек.");
  assert.equal(summary(guides.projects.lessons), "5 примеров · около 35 сек.");
  assert.equal(summary(guides.coins.lessons), "6 примеров · около 55 сек.");
});

test("Введение предваряет каждую тему, из оглавления открывается любой пример", () => {
  for (const guide of guideIds) {
    assert.equal(startPage(guide), 0);
    assert.ok(guides[guide].question.endsWith("?"));
    assert.ok(guides[guide].description.length);
    assert.ok(guides[guide].practice.length);
    guides[guide].lessons.forEach((lesson, index) => {
      assert.equal(startPage(guide, lesson.id), index + 1);
    });
  }
  assert.equal(startPage("coins", "calendar"), 0);
});

test("Награда за достижение сохраняет название при смене типа и не списывает монеты", () => {
  const initial = frame("earnReward", 2450);
  assert.equal(initial.goalDraft.type, "wish");
  assert.equal(initial.goalDraft.title, "Любимый десерт");
  const draft = frame("earnReward", 4850).goalDraft;
  assert.equal(draft.type, "reward");
  assert.equal(draft.reward, initial.goalDraft.title);
  assert.equal(draft.title, "Прочитать книгу");
  const saved = frame("earnReward", 6850);
  assert.equal(saved.goals[1].reward, draft.reward);
  assert.equal(saved.goals[1].title, draft.title);
  assert.equal(isCompletedGoal(saved.goals[1]), false);
  const completed = frame("earnReward", 8800);
  assert.equal(isCompletedGoal(completed.goals[1]), true);
  assert.equal(completed.balance, initial.balance);
});

test("Перенос и удаление раскрывают обе кнопки до касания и удерживают их до результата", () => {
  for (const lesson of [...guides.planning.lessons, ...extraExamples]) {
    if (lesson.id !== "move" && lesson.id !== "restore") continue;
    const [start, press] = lesson.steps;
    assert.deepEqual(swipeFrame(start), { swipe: 0, touch: true });
    const halfway = swipeFrame(start + 350);
    assert.ok(halfway.touch && halfway.swipe > 0 && halfway.swipe < 1);
    for (const time of [press - 1000, press, press + 250]) {
      assert.deepEqual(swipeFrame(time), { swipe: 1, touch: false });
      assert.equal(frame(lesson.id, time).tasks.length, 1);
    }
    assert.deepEqual(swipeFrame(press + 300), { swipe: 0, touch: false });
  }
});

test("Описание, чек-лист, напоминание и награда показаны в настройках одной задачи", () => {
  const initial = frame("todayTask", 4800).tasks[0];
  const draft = frame("taskOptions", 19500).taskDraft;
  assert.equal(draft.title, initial.title);
  assert.equal(draft.expanded, true);
  assert.equal(draft.date, today);
  assert.equal(draft.description, "Ручная кладь до 10 кг");
  assert.equal(draft.difficulty, "high");
  assert.equal(draft.reward, "25");
  const saved = frame("taskOptions", duration(guides.planning.lessons[2]))
    .tasks[0];
  assert.equal(saved.description, draft.description);
  assert.equal(saved.reminderTime, draft.reminder);
  assert.deepEqual(saved.checklist, draft.checklist);
  assert.equal(saved.rewardOverride, Number(draft.reward));
  assert.equal(saved.difficulty, draft.difficulty);
  const moved = frame("move", 5000).tasks[0];
  assert.equal(moved.title, initial.title);
  assert.deepEqual(moved.checklist, saved.checklist);
});

test("Настройки идут вторыми, виды наград объясняются до покупок и достижений", () => {
  const lessons = guides.coins.lessons;
  assert.deepEqual(
    lessons.map((l) => l.id),
    [
      "difficulty",
      "rates",
      "custom",
      "rewardKinds",
      "coinReward",
      "earnReward",
    ],
  );
  assert.equal(frame("rates", 0).rates.medium, 10);
  assert.equal(frame("rates", duration(lessons[1])).rates.medium, 15);
  assert.equal(frame("custom", 0).rates.medium, 15);
  assert.equal(frame("rewardKinds", 2100).goalDraft.type, "reward");
  assert.equal(frame("rewardKinds", 4000).goalDraft.type, "wish");
  assert.deepEqual(
    frame("rewardKinds", 6900).goals.map((goal) => goal.type),
    ["wish", "reward"],
  );
  const purchase = frame("coinReward", 9900);
  assert.equal(purchase.goals[0].price, 30);
  assert.equal(purchase.goals[0].purchaseCount, 1);
  assert.equal(purchase.goals[0].repeatable, true);
  assert.equal(isCompletedGoal(purchase.goals[0]), false);
  assert.equal(frame("coinReward", 0).balance - purchase.balance, 30);
  assert.deepEqual(
    frame("coinReward", duration(lessons[4])).goals,
    frame("earnReward", 0).goals,
  );
  for (const [index, lesson] of lessons.entries()) {
    if (!index) continue;
    const prev = lessons[index - 1];
    assert.equal(
      frame(lesson.id, 0).balance,
      frame(prev.id, duration(prev)).balance,
    );
  }
});

test("Чтение связывает расписание, повторные отметки, серию и историю", () => {
  for (const lesson of guides.habits.lessons) {
    const { habits } = frame(lesson.id, duration(lesson));
    assert.equal(habits[0].title, "Читать 10 минут");
  }
  assert.equal(frame("habitMultiple", 4000).habits[0].repeatable, true);
  assert.equal(frame("streak", 5600).habits[0].marks.length, 5);
  assert.equal(frame("history", 0).balance, 60);
  assert.equal(frame("history", 7000).balance, 70);
});

test("Проект сохраняет обе задачи и разные даты, гайд завершается фильтром", () => {
  const tasks = frame("projectPlan", 5400).tasks;
  const dated = frame("projectDates", 5600).tasks;
  assert.deepEqual(
    dated.map((t) => t.title),
    tasks.map((t) => t.title),
  );
  assert.deepEqual(
    dated.map((t) => t.scheduledDate),
    [today, "2025-01-01"],
  );
  assert.ok(dated.every((t) => t.projectId === 1));
  assert.deepEqual(frame("projectFilter", 3000).tasks.slice(0, 2), dated);
  assert.equal(guides.projects.lessons.at(-1)?.id, "projectFilter");
});

test("Все группы матрицы разбираются на одном списке, затем отчёт становится срочным", () => {
  assert.deepEqual(
    guides.matrix.lessons
      .slice(1, 5)
      .map((lesson) => matrixHighlight(lesson.id, duration(lesson))),
    ["do", "plan", "delegate", "review"],
  );
  const list = frame("quadrants", 8400).tasks;
  for (const lesson of guides.matrix.lessons.slice(1, 5)) {
    assert.deepEqual(
      frame(lesson.id, duration(lesson)).tasks.map((t) => [
        t.title,
        t.matrixQuadrant,
      ]),
      list.map((t) => [t.title, t.matrixQuadrant]),
    );
  }
  assert.deepEqual(frame("matrixDrag", 0).tasks, list);
  assert.equal(frame("matrixDrag", 4500).tasks[0].matrixQuadrant, "do");
});

test("Планирование показывает три представления одного списка без повторного ввода даты", () => {
  assert.equal(guides.habits.title, "Привычки");
  const [day, , , , list, month, actions] = guides.planning.lessons;
  assert.equal(guides.planning.overview, null);
  assert.deepEqual(
    guides.planning.lessons.map((l) => l.id),
    [
      "todayTask",
      "voice",
      "taskOptions",
      "weekly",
      "capture",
      "monthView",
      "sort",
    ],
  );
  for (const [lesson, date] of [
    [day, today],
    [list, null],
  ] as const) {
    const draft = frame(lesson.id, lesson.steps.at(-2)!);
    assert.equal(draft.form?.name, "task");
    assert.equal(draft.taskDraft.date, date);
    assert.equal(draft.taskDraft.picker, undefined);
  }
  assert.equal(frame(list.id, 1800).filter.filter, "upcoming");
  assert.equal(frame(list.id, 3500).filter.filter, "all");
  const all = frame(list.id, duration(list));
  assert.equal(all.tasks.at(-1)?.scheduledDate, null);
  assert.deepEqual(
    actions.cues.map(([target]) => target),
    ["drag", "swipe"],
  );
  const calendar = frame(month.id, duration(month));
  assert.deepEqual(calendar.tasks, all.tasks);
  assert.equal(calendar.showCalendarList, true);
  assert.equal(calendar.calendarDate, today);
  assert.deepEqual(
    calendarTasksByDate(calendar.tasks).get(today),
    frame(actions.id, 0).tasks,
  );
  assert.deepEqual(
    month.cues.map(([target]) => target),
    ["calendarToday"],
  );
  for (const date of ["2024-02-01", "2024-02-29", "2025-01-01", "2025-12-31"]) {
    const initial = guideFrame(month.id, 0, date);
    assert.equal(initial.calendarDate.slice(0, 7), date.slice(0, 7));
    assert.notEqual(initial.calendarDate, date);
    assert.equal(
      guideFrame(month.id, duration(month), date).calendarDate,
      date,
    );
  }
});

test("Диктовка показана между двумя удержаниями кнопки, затем возвращается текстовый режим", () => {
  const lesson = guides.planning.lessons[1];
  assert.equal(lesson.id, "voice");
  assert.ok(duration(lesson) >= 12000 && duration(lesson) <= 15000);
  const frames = lesson.steps.map((t) => frame(lesson.id, t));
  assert.deepEqual(
    frames.map((f) => f.voice),
    [false, false, true, true, true, true, true, false],
  );
  assert.deepEqual(
    frames.map((f) => f.form?.name ?? null),
    [null, "mode", null, "task", "task", null, "mode", null],
  );
  assert.equal(frames[3].taskDraft.recording, true);
  assert.equal(frames[4].taskDraft.recording, false);
  assert.equal(frames[4].taskDraft.title, "Купить хлеб");
  assert.equal(frames[7].tasks.length, 1);
  assert.deepEqual(
    lesson.cues.filter(([, , hold]) => hold).map(([target]) => target),
    ["add", "add"],
  );
});

test("Настройка начинается с закрытого календаря и показывает выбор времени до сохранения", () => {
  const lesson = guides.planning.lessons[2];
  assert.equal(lesson.id, "taskOptions");
  assert.ok(duration(lesson) >= 18000 && duration(lesson) <= 22000);
  const frames = lesson.steps.map((t) => frame(lesson.id, t));
  assert.equal(frame(lesson.id, 0).taskDraft.picker, undefined);
  assert.equal(lesson.cues[0][0], "date");
  assert.equal(frames[0].taskDraft.picker, undefined);
  assert.equal(frames[1].taskDraft.picker, "date");
  assert.equal(frames[2].taskDraft.picker, undefined);
  assert.equal(frames[3].previewTime, "18:00");
  assert.equal(frames[4].previewTime, "18:30");
  assert.equal(frames[5].previewTime, undefined);
  assert.equal(frames[5].taskDraft.reminder, "18:30");
  assert.equal(frames[6].taskDraft.picker, "difficulty");
});

test("В сравнении наград на одном примере показаны цена и условие", () => {
  const price = frame("rewardKinds", 1350).goalDraft;
  const target = frame("rewardKinds", 3400).goalDraft;
  assert.equal(price.price, "30");
  assert.equal(price.title, "Кофе в кафе");
  assert.equal(target.reward, price.title);
  assert.equal(target.title, "Прочитать книгу");
  assert.deepEqual(frame("rewardKinds", 4000).goalDraft, price);
});

test("Настройка расписания показывает вход в привычку и отключение выходных с завтрашнего дня", () => {
  const lesson = guides.habits.lessons.find((item) => item.id === "schedule")!;
  const steps = lesson.steps.map((time) => frame(lesson.id, time));
  assert.deepEqual(
    steps.map((state) => state.section),
    ["Habits", "history", "history", "history", "history", "history"],
  );
  assert.deepEqual(
    steps.map((state) => state.form?.name),
    [undefined, undefined, "habit", "habit", "habit", undefined],
  );
  assert.deepEqual(
    steps.slice(2, 5).map((state) => state.habitDraft.days.length),
    [7, 6, 5],
  );
  assert.deepEqual(steps.at(-1)!.habits[0].schedules, [
    { effectiveFrom: today, weekdays: [1, 2, 3, 4, 5, 6, 0] },
    { effectiveFrom: "2025-01-01", weekdays: [1, 2, 3, 4, 5] },
  ]);
});

test("Новая задача наследует проект, существующая привязывается только после сохранения", () => {
  const [, create, link, move] = guides.projects.lessons;
  const [list, project, draft, added] = create.steps.map((t) =>
    frame(create.id, t),
  );
  assert.equal(list.section, "Projects");
  assert.equal(project.section, "projectDetail");
  assert.equal(draft.taskDraft.projectId, 1);
  assert.equal(draft.taskDraft.title, "Забронировать жильё");
  assert.deepEqual(
    added.tasks.map((task) => task.projectId),
    [null, 1],
  );
  const [before, edit, choice, selected, saved] = link.steps.map((t) =>
    frame(link.id, t),
  );
  assert.deepEqual(before.tasks, added.tasks);
  assert.equal(edit.editTaskId, 1);
  assert.equal(choice.taskDraft.picker, "project");
  assert.equal(selected.taskDraft.projectId, 1);
  assert.deepEqual(selected.tasks, before.tasks);
  assert.deepEqual(
    saved.tasks.map((task) => task.projectId),
    [1, 1],
  );
  const [start, opened, dates, tomorrow, moved] = move.steps.map((t) =>
    frame(move.id, t),
  );
  assert.deepEqual(start.tasks, saved.tasks);
  assert.equal(opened.editTaskId, 2);
  assert.equal(opened.taskDraft.picker, undefined);
  assert.equal(dates.taskDraft.picker, "date");
  assert.equal(tomorrow.taskDraft.date, "2025-01-01");
  assert.equal(moved.tasks[1].scheduledDate, tomorrow.taskDraft.date);
});

test("В матрице группу назначают существующему отчёту через форму задачи", () => {
  const lesson = guides.matrix.lessons.find((item) => item.id === "assign")!;
  const [list, open, choose, save, result] = lesson.steps.map((t) =>
    frame(lesson.id, t),
  );
  assert.equal(list.tasks[0].matrixQuadrant, null);
  assert.equal(open.editTaskId, list.tasks[0].id);
  assert.equal(choose.taskDraft.picker, "matrix");
  assert.equal(save.taskDraft.matrix, "plan");
  assert.deepEqual(result.tasks[0], {
    ...list.tasks[0],
    matrixQuadrant: "plan",
  });
});

test("Монеты начисляются за три готовые задачи разной сложности без открытия формы", () => {
  const lesson = guides.coins.lessons[0];
  const frames = lesson.steps.map((t) => frame(lesson.id, t));
  assert.deepEqual(
    lesson.cues.map(([target]) => target),
    ["task:1", "task:2", "task:3"],
  );
  assert.deepEqual(
    frames.map((f) => f.balance),
    [0, 5, 15, 35],
  );
  frames.forEach((state, index) => {
    assert.equal(state.form, null);
    assert.deepEqual(
      state.tasks.map((task) => task.difficulty),
      ["low", "medium", "high"],
    );
    assert.equal(state.tasks.filter((task) => task.completedAt).length, index);
  });
  assert.deepEqual(frame("rates", 0).tasks, frames.at(-1)?.tasks);
});

test("Настройка монет начинается с меню и показывает прокрутку до раздела перед открытием тарифов", () => {
  const lesson = guides.coins.lessons[1];
  assert.deepEqual(
    lesson.cues.map(([target]) => target),
    ["menu", "settings", "coinSettings", "rate", "save"],
  );
  const frames = lesson.steps.map((t) => frame(lesson.id, t));
  assert.deepEqual(
    frames.map((f) => f.section),
    [
      "Tasks",
      "Tasks",
      "Settings",
      "CoinSettings",
      "CoinSettings",
      "CoinSettings",
    ],
  );
  assert.equal(frames[0].form, null);
  assert.equal(frames[1].form?.name, "menu");
  assert.equal(frame("rates", 3500).previewCoins, "top");
  assert.equal(frame("rates", 4700).previewCoins, "scroll");
  assert.equal(frames[2].previewCoins, "focus");
  assert.equal(frames[3].rates.medium, 10);
  assert.equal(frames[4].rates.medium, 15);
});

test("В привычках сравнение дано во вступлении, первая демонстрация сразу создаёт привычку", () => {
  assert.match(guides.habits.description, /задача/);
  const first = guides.habits.lessons[0];
  assert.equal(first.id, "habitNew");
  assert.equal(frame(first.id, 0).section, "Habits");
  assert.equal(frame(first.id, first.steps[1]).form?.name, "habit");
});
