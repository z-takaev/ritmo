export const onboardingMetadataKey = "onboarding_v1";
export const sectionHints = {
  Habits: {
    title: "Маленькие шаги становятся привычкой",
    description:
      "Выберите дни повторения и отмечайте выполнение. Серия поможет видеть регулярность.",
  },
  Goals: {
    title: "Награда, которую выбираете вы",
    description:
      "Задайте цель с наградой за достижение или создайте награду, которую можно купить за монеты.",
  },
  Calendar: {
    title: "Ваши планы на месяц",
    description:
      "Выберите день, чтобы посмотреть задачи. Кнопка «+» добавит задачу на выбранную дату.",
  },
  Profile: {
    title: "Каждый шаг имеет значение",
    description:
      "Здесь собран прогресс за неделю и месяц: выполненные дела, активность и серии привычек.",
  },
} as const;
export type HintSection = keyof typeof sectionHints;
export type OnboardingStatus = "new" | "offer" | "done";
export type OnboardingState = {
  status: OnboardingStatus;
  dismissedHints: HintSection[];
};
export function initialOnboardingState(freshInstall: boolean): OnboardingState {
  return { status: freshInstall ? "new" : "offer", dismissedHints: [] };
}
export function validateOnboardingState(
  value: unknown,
): asserts value is OnboardingState {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length !== 2 ||
    !("status" in value) ||
    !["new", "offer", "done"].includes(String(value.status)) ||
    !("dismissedHints" in value) ||
    !Array.isArray(value.dismissedHints) ||
    value.dismissedHints.some(
      (section: unknown) =>
        typeof section !== "string" || !Object.hasOwn(sectionHints, section),
    ) ||
    new Set(value.dismissedHints).size !== value.dismissedHints.length
  )
    throw new Error("Некорректные данные знакомства с приложением.");
}
