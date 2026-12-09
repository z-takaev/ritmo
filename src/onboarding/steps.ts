export const tourSteps = [
  {
    section: "Tasks",
    target: "task-add",
    title: "Добавляйте дела",
    description:
      "Нажмите «+», чтобы записать задачу и выбрать удобный день. Во время знакомства создавать её не нужно.",
  },
  {
    section: "Tasks",
    target: "task-complete",
    title: "Отмечайте выполненное",
    description:
      "Кружок слева завершает задачу. За выполненные дела вы получаете монеты. Сейчас ничего отмечать не нужно.",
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
    title: "Создавайте привычки",
    description:
      "Для регулярных дел добавьте привычку, выберите дни повторения и отмечайте выполнение.",
  },
  {
    section: "Goals",
    target: "goal-add",
    title: "Выбирайте свои награды",
    description:
      "Здесь можно создать цель с наградой за достижение или награду за накопленные монеты.",
  },
  {
    section: "Calendar",
    target: "calendar-grid",
    title: "Планируйте по датам",
    description:
      "Выберите день в календаре, чтобы увидеть его задачи. Кнопка «+» добавит дело на выбранную дату.",
  },
  {
    section: "Profile",
    target: "profile-period",
    title: "Замечайте прогресс",
    description:
      "Переключайте неделю и месяц, чтобы смотреть выполненные дела, активность и серии привычек.",
  },
] as const;
export type TourSection = (typeof tourSteps)[number]["section"];
export type TourTargetId = (typeof tourSteps)[number]["target"];
