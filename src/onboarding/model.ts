export const welcomePendingKey = "welcome_pending_v1";
export const onboardingMetadataKey = "onboarding_v1";
// Поле старого знакомства сохраняется для совместимости резервных копий.
const legacyHintSections = ["Habits", "Goals", "Calendar", "Profile"] as const;
export type HintSection = (typeof legacyHintSections)[number];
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
        typeof section !== "string" ||
        !legacyHintSections.some((known) => known === section),
    ) ||
    new Set(value.dismissedHints).size !== value.dismissedHints.length
  )
    throw new Error("Некорректные данные знакомства с приложением.");
}

export const sectionToursMetadataKey = "section_tours_v1";
export function validateSeenSections(
  value: unknown,
): asserts value is import("./steps").EntrySection[] {
  if (
    !Array.isArray(value) ||
    new Set(value).size !== value.length ||
    value.some(
      (section: unknown) =>
        typeof section !== "string" ||
        !["AllTasks", "Calendar", "Projects", "Profile"].includes(section),
    )
  )
    throw new Error("Некорректные данные знакомства с разделами.");
}
