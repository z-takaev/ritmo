import type { Difficulty } from "../tasks/model";
import { weekdays } from "./model";

export const ideaCategories = [
  "Спорт и активность",
  "Питание и вода",
  "Сон и режим дня",
  "Саморазвитие",
  "Ментальное здоровье",
  "Продуктивность",
  "Дом и уход за собой",
  "Финансы",
  "Отказ от вредных привычек",
] as const;

export type IdeaCategory = (typeof ideaCategories)[number];
export type HabitIdea = {
  category: IdeaCategory;
  title: string;
  difficulty: Difficulty;
  weekdays: readonly number[];
  repeatable?: boolean;
  starterOrder?: number;
};

const daily = weekdays.map((day) => day.value);
const workdays = [1, 2, 3, 4, 5];

function idea(
  category: IdeaCategory,
  title: string,
  difficulty: Difficulty,
  days: readonly number[] = daily,
  options?: Pick<HabitIdea, "repeatable" | "starterOrder">,
): HabitIdea {
  return { category, title, difficulty, weekdays: days, ...options };
}

const ideas = [
  idea("Спорт и активность", "Сделать утреннюю зарядку", "low", daily, {
    starterOrder: 3,
  }),
  idea("Спорт и активность", "Пройти 10 000 шагов", "high"),
  idea("Спорт и активность", "Прогуляться 20 минут", "medium", daily, {
    starterOrder: 4,
  }),
  idea("Спорт и активность", "Сходить в спортзал", "high", [1, 3, 5]),
  idea("Спорт и активность", "Выйти на пробежку", "high", [1, 3, 5]),
  idea("Спорт и активность", "Сделать растяжку", "low"),
  idea(
    "Спорт и активность",
    "Провести домашнюю тренировку",
    "medium",
    [2, 4, 6],
  ),
  idea("Спорт и активность", "Заняться йогой", "medium", [2, 4, 6]),

  idea("Питание и вода", "Выпить стакан воды", "low", daily, {
    starterOrder: 1,
    repeatable: true,
  }),
  idea("Питание и вода", "Позавтракать", "low"),
  idea("Питание и вода", "Съесть фрукт", "low"),
  idea("Питание и вода", "Добавить овощи к приёму пищи", "low"),
  idea("Питание и вода", "Приготовить еду дома", "medium"),
  idea("Питание и вода", "Провести день без сладкого", "medium"),
  idea("Питание и вода", "Провести день без фастфуда", "medium"),

  idea("Сон и режим дня", "Встать до 7:00", "medium", workdays),
  idea("Сон и режим дня", "Встать с первого будильника", "medium", workdays),
  idea("Сон и режим дня", "Лечь спать до 23:00", "medium"),
  idea("Сон и режим дня", "Спать не менее 8 часов", "medium"),
  idea("Сон и режим дня", "Убрать телефон за час до сна", "medium"),

  idea("Саморазвитие", "Читать 10 минут", "low", daily, { starterOrder: 2 }),
  idea("Саморазвитие", "Заниматься иностранным языком", "medium", workdays),
  idea("Саморазвитие", "Выучить 5 новых слов", "medium", workdays),
  idea("Саморазвитие", "Пройти урок онлайн-курса", "medium", [2, 4]),
  idea("Саморазвитие", "Уделить 30 минут обучению", "medium", workdays),

  idea("Ментальное здоровье", "Медитировать 5 минут", "medium"),
  idea("Ментальное здоровье", "Вести личный дневник", "low"),
  idea("Ментальное здоровье", "Записать 3 благодарности", "low"),
  idea("Ментальное здоровье", "Сделать дыхательное упражнение", "low", daily, {
    repeatable: true,
  }),
  idea("Ментальное здоровье", "Уделить время любимому хобби", "medium", [6, 0]),
  idea("Ментальное здоровье", "Пообщаться с близкими", "low"),

  idea("Продуктивность", "Составить план на день", "low", daily, {
    starterOrder: 6,
  }),
  idea("Продуктивность", "Выполнить главное дело дня", "high", workdays),
  idea(
    "Продуктивность",
    "Поработать 25 минут без отвлечений",
    "medium",
    workdays,
    { repeatable: true },
  ),
  idea("Продуктивность", "Сделать перерыв от работы", "low", workdays, {
    repeatable: true,
  }),
  idea("Продуктивность", "Подвести итоги дня", "low"),

  idea("Дом и уход за собой", "Заправить кровать", "low", daily, {
    starterOrder: 5,
  }),
  idea("Дом и уход за собой", "Почистить зубы", "low", daily, {
    repeatable: true,
  }),
  idea("Дом и уход за собой", "Использовать зубную нить", "low"),
  idea("Дом и уход за собой", "Выполнить уход за кожей", "low"),
  idea("Дом и уход за собой", "Уделить 15 минут уборке", "medium"),
  idea("Дом и уход за собой", "Помыть посуду перед сном", "low"),

  idea("Финансы", "Записать расходы за день", "low"),
  idea("Финансы", "Отложить деньги", "medium", [5]),
  idea("Финансы", "Провести день без лишних покупок", "medium"),
  idea("Финансы", "Спланировать бюджет на неделю", "medium", [0]),

  idea("Отказ от вредных привычек", "День без курения", "high"),
  idea("Отказ от вредных привычек", "День без алкоголя", "high"),
  idea("Отказ от вредных привычек", "День без социальных сетей", "high", [0]),
  idea("Отказ от вредных привычек", "Утро без телефона", "medium"),
];

const starters = ideas
  .filter((item) => item.starterOrder !== undefined)
  .sort((a, b) => (a.starterOrder ?? 0) - (b.starterOrder ?? 0));

export function ideaSections(category: IdeaCategory | "Все") {
  if (category !== "Все")
    return [
      {
        title: category,
        items: ideas.filter((item) => item.category === category),
      },
    ];
  return [
    { title: "Для лёгкого старта", items: starters },
    ...ideaCategories.map((title) => ({
      title,
      items: ideas.filter(
        (item) => item.category === title && item.starterOrder === undefined,
      ),
    })),
  ];
}

export function ideaSchedule(days: readonly number[]) {
  if (days.length === 7) return "Ежедневно";
  if (days.length === 5 && workdays.every((day) => days.includes(day)))
    return "По будням";
  return weekdays
    .filter((day) => days.includes(day.value))
    .map((day) => day.label)
    .join(", ");
}
