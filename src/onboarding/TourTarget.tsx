import {
  useEffect,
  useRef,
  type ComponentRef,
  type PropsWithChildren,
} from "react";
import { useIsFocused } from "@react-navigation/native";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useOptionalTour } from "./TourContext";
import { tourSteps, type TourSection, type TourTargetId } from "./steps";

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
}: PropsWithChildren<{ id: TourTargetId; style?: StyleProp<ViewStyle> }>) {
  const ref = useTourAnchor(id);
  return (
    <View
      ref={ref}
      collapsable={false}
      style={style}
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
  const step = useOptionalTour()?.step;
  const callback = useRef(scrollToStart);
  callback.current = scrollToStart;
  useEffect(() => {
    if (
      section &&
      step !== undefined &&
      step !== null &&
      tourSteps[step].section === section
    ) {
      const frame = requestAnimationFrame(() => callback.current());
      return () => cancelAnimationFrame(frame);
    }
  }, [section, step]);
}
