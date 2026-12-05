import { useEffect, useState } from "react";
import { AccessibilityInfo, Easing } from "react-native";

// Для нативного Android-stack та же длительность задана в withFastNavigation.cjs.
export const navigationDuration = 130;
export const tabIndicatorDuration = 160;
export const navigationEasing = Easing.out(Easing.cubic);

export function useReducedNavigationMotion() {
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    let active = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        receivedChange = true;
        setReducedMotion(enabled);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (active && !receivedChange) setReducedMotion(enabled);
      },
      () => {},
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reducedMotion;
}
