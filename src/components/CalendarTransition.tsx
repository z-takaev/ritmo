import { useLayoutEffect, useRef, type PropsWithChildren } from "react";
import { Animated, Easing, View } from "react-native";
import { useReducedNavigationMotion } from "../navigation/motion";

export function CalendarTransition({
  period,
  children,
}: PropsWithChildren<{ period: string }>) {
  const previous = useRef(period);
  const offset = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const reducedMotion = useReducedNavigationMotion();
  useLayoutEffect(() => {
    if (reducedMotion) {
      previous.current = period;
      offset.setValue(0);
      opacity.setValue(1);
      return;
    }
    if (previous.current === period) return;
    const direction = period > previous.current ? 1 : -1;
    previous.current = period;
    offset.stopAnimation();
    opacity.stopAnimation();
    offset.setValue(reducedMotion ? 0 : direction * 32);
    opacity.setValue(reducedMotion ? 1 : 0.4);
    const animation = Animated.parallel([
      Animated.timing(offset, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [period, reducedMotion, offset, opacity]);
  return (
    <View style={{ overflow: "hidden" }}>
      <Animated.View style={{ opacity, transform: [{ translateX: offset }] }}>
        {children}
      </Animated.View>
    </View>
  );
}
