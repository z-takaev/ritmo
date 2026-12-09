import {
  useEffect,
  useRef,
  type ComponentRef,
  type PropsWithChildren,
} from "react";
import { useIsFocused } from "@react-navigation/native";
import {
  View,
  type StyleProp,
  type ViewStyle,
  type ViewProps,
} from "react-native";
import { useOptionalTour } from "./TourContext";
import type { EntrySection, TourSection, TourTargetId } from "./steps";

export function useTourAnchor(id?: TourTargetId) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const focused = useIsFocused();
  const currentFocus = useRef(focused);
  currentFocus.current = focused;
  const register = useOptionalTour()?.register;
  useEffect(() => {
    if (id && register)
      return register(id, { ref, focused: () => currentFocus.current });
  }, [id, register]);
  return ref;
}
export function TourTarget({
  id,
  style,
  children,
  onLayout,
}: PropsWithChildren<{
  id: TourTargetId;
  style?: StyleProp<ViewStyle>;
  onLayout?: ViewProps["onLayout"];
}>) {
  const ref = useTourAnchor(id);
  return (
    <View
      ref={ref}
      collapsable={false}
      style={style}
      onLayout={onLayout}
      testID={`tour-target-${id}`}
    >
      {children}
    </View>
  );
}
export function useTourScroll(
  section: TourSection | undefined,
  scrollToStart: () => void,
) {
  const tour = useOptionalTour();
  const step = tour?.step;
  const currentSection = tour?.currentSection;
  const callback = useRef(scrollToStart);
  callback.current = scrollToStart;
  useEffect(() => {
    if (
      section &&
      step !== undefined &&
      step !== null &&
      currentSection === section
    ) {
      const frame = requestAnimationFrame(() => callback.current());
      return () => cancelAnimationFrame(frame);
    }
  }, [section, step, currentSection]);
}

export function useSectionTour(section: EntrySection) {
  const focused = useIsFocused();
  const tour = useOptionalTour();
  const start = tour?.startSection;
  useEffect(() => {
    if (focused && tour?.step === null) start?.(section);
  }, [focused, section, start, tour?.step]);
}
