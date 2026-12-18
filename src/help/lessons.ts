import {
  taskTitle,
  habitTitle,
  rewardTitle,
  goalTitle,
  goalReward,
} from "./exampleData";

export const introduction = [
  {
    id: "create",
    title: "Запланируйте дела",
    description:
      "На экране «Сегодня» нажмите «+», введите название и нажмите «Добавить задачу». Так вы сможете запланировать все свои дела на день.",
    steps: [900, 4100, 6200],
  },
  {
    id: "complete",
    title: "Получайте монеты",
    description:
      "Прочитали 20 страниц? Отметьте задачу выполненной. Ritmo сразу зачислит первые монеты на ваш баланс.",
    steps: [1600, 4200],
  },
  {
    id: "habit",
    title: "Развивайте привычки",
    description:
      "В «Привычках» нажмите «+» и выберите дни для утренней зарядки. За каждое выполнение вы получаете монеты. Серия показывает, сколько занятий подряд вы не пропустили.",
    steps: [800, 3650, 4550, 5250, 8000],
  },
  {
    id: "reward",
    title: "Создайте награды",
    description:
      "В «Целях» нажмите «+». Выберите «С наградой» для цели «Прочитать книгу» и пообещайте себе десерт. Затем добавьте поход в кино «За монеты».",
    steps: [650, 3300, 4550, 5700, 8050, 10000],
  },
  {
    id: "buy",
    title: "Потратьте монеты",
    description:
      "Накопили 100 монет на поход в кино? Нажмите «Купить». Ritmo спишет виртуальные монеты с баланса. Билет в кино вы покупаете сами.",
    steps: [1700, 4300],
  },
  {
    id: "profile",
    title: "Следите за прогрессом",
    description:
      "За выполнение задач и привычек вы получаете опыт (XP) и повышаете уровень. В «Профиле» смотрите статистику за неделю или месяц и серии привычек.",
    steps: [900, 2800, 5100, 7000],
  },
] as const;

export type Lesson = (typeof introduction)[number];

export function duration(lesson: Lesson) {
  return lesson.steps[lesson.steps.length - 1];
}

export function sceneFrame({ id }: Lesson, time: number) {
  const profile = id === "profile";
  const section = profile
    ? "Profile"
    : id === "create" || id === "complete"
      ? "Tasks"
      : id === "habit"
        ? "Habits"
        : "Goals";
  const purchased = id === "profile" || (id === "buy" && time >= 2000);
  const completed = profile || (id === "complete" && time >= 1900);
  const secondForm = id === "reward" && time >= 4850;
  const start =
    id === "create" ? 1200 : id === "habit" ? 1100 : secondForm ? 4850 : 950;
  const end =
    id === "create" ? 4700 : id === "habit" ? 4100 : secondForm ? 8450 : 3700;
  const showForm =
    (id === "create" || id === "habit" || id === "reward") &&
    time >= start &&
    time < end;
  let days = profile ? 9 : -1;
  if (id === "habit" && time >= end) {
    // Первая отметка показана отдельно, затем ещё восемь дней в ускоренной записи.
    days =
      time < 4850
        ? 0
        : time < 5700
          ? 1
          : Math.min(9, 2 + Math.floor((time - 5700) / 210));
  }
  const balance =
    section === "Tasks"
      ? completed
        ? 10
        : 0
      : id === "habit"
        ? 10 + Math.max(0, days) * 10
        : purchased
          ? 0
          : 100;
  const typing = (value: string, from: number, delay: number) =>
    value.slice(0, Math.max(0, Math.floor((time - from) / delay)));
  const wish = secondForm && time >= 6000;
  const title =
    id === "create"
      ? typing(taskTitle, 1650, 95)
      : id === "habit"
        ? typing(habitTitle, 1350, 75)
        : secondForm
          ? typing(rewardTitle, 5050, 65)
          : typing(goalTitle, 1200, 50);
  return {
    section,
    balance,
    days,
    showForm,
    slide: Math.max(0, 1 - (time - start) / 240, 1 - (end - time) / 200),
    showTask: profile || id === "complete" || (id === "create" && time >= end),
    completed,
    showGoal:
      id === "buy" || id === "profile" || (id === "reward" && time >= 3700),
    showReward: id === "buy" || id === "profile" || (secondForm && time >= end),
    period: profile && time >= 3100 && time < 5400 ? "month" : "week",
    purchased,
    title,
    wish,
    reward: id === "reward" && !secondForm ? typing(goalReward, 2050, 55) : "",
    price: wish ? typing("100", 6400, 185) : "",
  } as const;
}
