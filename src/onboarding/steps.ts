import type { MainRouteName } from "../navigation/items";

export type EntrySection = "AllTasks" | "Calendar" | "Projects" | "Profile";
export type TourSection = "Tasks" | "Habits" | "Goals" | EntrySection;
export type TourTargetId =
  | "task-add"
  | "task-complete"
  | "balance"
  | "habit-add"
  | "goal-add"
  | "calendar-grid"
  | "profile-period"
  | "all-tasks-filters"
  | "projects-add"
  | `tab-${MainRouteName}`;
export type TourStep = {
  section: TourSection;
  target: TourTargetId;
  navigationTarget?: TourTargetId;
  title: string;
  description: string;
};

export const tourSteps: readonly TourStep[] = [
  {
    section: "Tasks",
    target: "task-add",
    navigationTarget: "tab-Tasks",
    title: "Добавляйте дела",
    description: "Нажмите «+», чтобы создать задачу и выбрать удобный день.",
  },
  {
    section: "Tasks",
    target: "task-complete",
    title: "Отмечайте выполненное",
    description:
      "Кружок слева завершает задачу. За выполненные дела вы получаете монеты.",
  },
  {
    section: "Tasks",
    target: "balance",
    title: "Ваши монеты",
    description:
      "Здесь ваш баланс. Награда за дело зависит от сложности — её можно настроить под себя.",
  },
  {
    section: "Habits",
    target: "habit-add",
    navigationTarget: "tab-Habits",
    title: "Создавайте привычки",
    description:
      "Для регулярных дел добавьте привычку, выберите дни повторения и отмечайте выполнение.",
  },
  {
    section: "Goals",
    target: "goal-add",
    navigationTarget: "tab-Goals",
    title: "Выбирайте свои награды",
    description:
      "Здесь можно создать цель с наградой за достижение или награду за накопленные монеты.",
  },
];

export const sectionTours: Record<EntrySection, TourStep> = {
  AllTasks: {
    section: "AllTasks",
    target: "all-tasks-filters",
    title: "Все задачи в одном месте",
    description:
      "Здесь собраны задачи на любые даты, в том числе просроченные и без даты. Фильтры помогут найти нужные по состоянию и проекту.",
  },
  Calendar: {
    section: "Calendar",
    target: "calendar-grid",
    title: "Планы на месяц",
    description:
      "В календаре видно, на какие дни запланированы задачи. Выберите день, чтобы увидеть полный список. Кнопка «+» добавит задачу на выбранную дату.",
  },
  Projects: {
    section: "Projects",
    target: "projects-add",
    navigationTarget: "tab-Projects",
    title: "Объединяйте задачи в проекты",
    description:
      "Создайте проект для работы, учёбы или личных дел. В форме задачи выберите нужный проект, а здесь открывайте его, чтобы видеть все связанные задачи.",
  },
  Profile: {
    section: "Profile",
    target: "profile-period",
    title: "Ваш прогресс за неделю и месяц",
    description:
      "Выберите период, чтобы увидеть выполненные задачи, отметки привычек и график активности. Ниже — серии привычек: они помогают замечать регулярность.",
  },
};
