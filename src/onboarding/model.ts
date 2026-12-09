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
