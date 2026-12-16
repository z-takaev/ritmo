import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type PropsWithChildren,
} from "react";
import { AppState, Keyboard, View } from "react-native";
import { BlurTargetView } from "expo-blur";
import { onboardingEnabled, useOnboarding } from "./OnboardingProvider";
import {
  sectionTours,
  tourSteps,
  type EntrySection,
  type TourSection,
  type TourTargetId,
} from "./steps";
import { TourOverlay } from "./TourOverlay";

import { TourContext, type TourAnchor } from "./TourContext";
export { useTour, useOptionalTour } from "./TourContext";

type TourProviderProps = PropsWithChildren<{
  begin: () => void;
  navigateTo: (section: TourSection) => void;
  restore: () => void;
  ready?: boolean;
}>;

export function TourProvider(props: TourProviderProps) {
  return onboardingEnabled ? (
    <ActiveTourProvider {...props} />
  ) : (
    <>{props.children}</>
  );
}
function ActiveTourProvider({
  children,
  begin,
  navigateTo,
  restore,
  ready = false,
}: TourProviderProps) {
  const { finish, state, seenSections, finishSection } = useOnboarding();
  const [step, setStep] = useState<number | null>(null);
  const [sectionTour, setSectionTour] = useState<EntrySection | null>(null);
  const currentStep =
    step === null
      ? null
      : sectionTour
        ? sectionTours[sectionTour]
        : tourSteps[step];
  const stepCount = sectionTour ? 1 : tourSteps.length;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appActive, setAppActive] = useState(
    AppState.currentState !== "background",
  );
  const root = useRef<ComponentRef<typeof View>>(null);
  const background = useRef<ComponentRef<typeof BlurTargetView>>(null);
  const anchors = useRef(new Map<TourTargetId, TourAnchor>()).current;
  const active = useRef(false);
  const saving = useRef(false);
  const [layoutRevision, setLayoutRevision] = useState(0);
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setAppActive(state === "active"),
    );
    return () => subscription.remove();
  }, []);
  const register = useCallback(
    (id: TourTargetId, anchor: TourAnchor) => {
      anchors.set(id, anchor);
      return () => {
        if (anchors.get(id) === anchor) anchors.delete(id);
      };
    },
    [anchors],
  );
  const start = useCallback(() => {
    if (active.current) return;
    active.current = true;
    Keyboard.dismiss();
    begin();
    setError(null);
    setSectionTour(null);
    setStep(0);
  }, [begin]);
  const startSection = useCallback(
    (section: EntrySection) => {
      if (
        active.current ||
        state.status === "new" ||
        seenSections.includes(section)
      )
        return;
      active.current = true;
      Keyboard.dismiss();
      begin();
      setError(null);
      setSectionTour(section);
      setStep(0);
    },
    [begin, state.status, seenSections],
  );
  const started = useRef(false);
  useEffect(() => {
    if (ready && state.status === "new" && !started.current) {
      started.current = true;
      start();
    }
  }, [ready, start, state.status]);
  useEffect(() => {
    if (currentStep) navigateTo(currentStep.section);
  }, [navigateTo, currentStep]);
  const leave = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      if (sectionTour) await finishSection(sectionTour);
      else await finish();
      restore();
      setStep(null);
      setSectionTour(null);
      active.current = false;
    } catch {
      setError("Не удалось сохранить знакомство. Попробуйте ещё раз.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }, [finish, finishSection, sectionTour, restore]);
  const move = useCallback(
    (direction: -1 | 1) => {
      if (saving.current) return;
      setError(null);
      setStep((current) =>
        current === null
          ? null
          : Math.max(0, Math.min(stepCount - 1, current + direction)),
      );
    },
    [stepCount],
  );
  const value = useMemo(
    () => ({
      step,
      start,
      register,
      sectionTour,
      currentSection: currentStep?.section ?? null,
      startSection,
    }),
    [step, start, register, sectionTour, currentStep, startSection],
  );
  return (
    <TourContext.Provider value={value}>
      <View
        ref={root}
        collapsable={false}
        style={{ flex: 1 }}
        onLayout={({ nativeEvent }) => {
          const { width, height } = nativeEvent.layout;
          setSize({ width, height });
          setLayoutRevision((value) => value + 1);
        }}
      >
        <BlurTargetView
          ref={background}
          style={{ flex: 1 }}
          pointerEvents={step === null ? "auto" : "none"}
          accessibilityElementsHidden={step !== null}
          aria-hidden={step !== null}
          importantForAccessibility={
            step === null ? "auto" : "no-hide-descendants"
          }
        >
          {children}
        </BlurTargetView>
        {step !== null && size && (
          <TourOverlay
            key={step}
            step={step}
            currentStep={currentStep!}
            stepCount={stepCount}
            isSectionTour={sectionTour !== null}
            root={root}
            background={background}
            anchors={anchors}
            layoutRevision={layoutRevision}
            initialSize={size}
            active={appActive}
            busy={busy}
            error={error}
            onBack={() => move(-1)}
            onNext={() => (step === stepCount - 1 ? void leave() : move(1))}
            onSkip={() => void leave()}
          />
        )}
      </View>
    </TourContext.Provider>
  );
}
