import { earnings, plan, price, rates, rewardTitle } from "./exampleData";

export const introduction = [
  {
    id: "create",
    title: "Планируйте свои дела",
    description:
      "Запишите задачи, которые хотите выполнить. Так будет проще организовать своё время, сосредоточиться на главном и ничего не забыть.",
    steps: [900, 4100, 5000, 5900, 7400],
  },
  {
    id: "challenge",
    title: "Превратите дела в игру",
    description: `Выберите сложность задачи. Чем сложнее дело, тем больше монет вы получите. За простое — ${rates.low}, за среднее — ${rates.medium}, за сложное — ${rates.high}.`,
    steps: [900, 2100, 3700, 5000, 6800],
  },
  {
    id: "reward",
    title: "Придумайте себе награду",
    description:
      "Выберите то, что вас порадует, и назначьте цену в монетах. Когда впереди ждёт награда, легче взяться даже за неприятное дело.",
    steps: [800, 3600, 5500],
  },
  {
    id: "complete",
    title: "Зарабатывайте монеты",
    description:
      "Отмечайте выполненные задачи и получайте монеты. Каждое сделанное дело приближает вас к награде.",
    steps: [1200, 2800, 4400, 6300],
  },
  {
    id: "buy",
    title: "Порадуйте себя",
    description:
      "Накопили достаточно монет? Купите награду в приложении и порадуйте себя в жизни. Вы это заслужили!",
    steps: [1700, 4300],
  },
  {
    id: "profile",
    title: "Следите за прогрессом",
    description:
      "Посмотрите, сколько дел вы выполнили за неделю или месяц. Когда видишь результат своих усилий, хочется продолжать.",
    steps: [900, 2800, 5100, 7000],
  },
] as const;

export type Lesson = (typeof introduction)[number];

export function duration(lesson: { steps: readonly number[] }) {
  return lesson.steps[lesson.steps.length - 1];
}

export function sceneFrame({ id, steps }: Lesson, time: number) {
  const profile = id === "profile";
  const editing = id === "challenge";
  const section = profile
    ? "Profile"
    : id === "reward" || id === "buy"
      ? "Goals"
      : "Tasks";
  const purchased = profile || (id === "buy" && time >= steps[0] + 300);
  const completedCount =
    profile || id === "buy"
      ? plan.length
      : id === "complete"
        ? steps.slice(0, -1).filter((tap) => time >= tap + 300).length
        : 0;
  const start = steps[0] + 300;
  const end = editing ? steps[3] + 400 : steps[1] + 400;
  const showForm =
    (id === "create" || editing || id === "reward") &&
    time >= start &&
    time < end;
  const typing = (value: string, from: number, delay: number) =>
    value.slice(0, Math.max(0, Math.floor((time - from) / delay)));
  return {
    section,
    balance: earnings(completedCount) - (purchased ? price : 0),
    taskCount:
      id === "create"
        ? [end, 5500, 6400].filter((at) => time >= at).length
        : plan.length,
    completedCount,
    difficultySaved: id !== "create" && (!editing || time >= end),
    showForm,
    slide: Math.max(0, 1 - (time - start) / 240, 1 - (end - time) / 200),
    picker:
      editing && time >= steps[1] + 300 && time < steps[2] + 300
        ? "difficulty"
        : undefined,
    difficulty: editing
      ? time >= steps[2] + 300
        ? plan[2].difficulty
        : "medium"
      : plan[0].difficulty,
    showReward:
      id === "complete" ||
      id === "buy" ||
      profile ||
      (id === "reward" && time >= end),
    period: profile && time >= 3100 && time < 5400 ? "month" : "week",
    purchased,
    title: editing
      ? plan[2].title
      : id === "reward"
        ? typing(rewardTitle, 1450, 80)
        : typing(plan[0].title, 1650, 95),
    price: id === "reward" ? typing(String(price), 2650, 185) : "",
  } as const;
}
