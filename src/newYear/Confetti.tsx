import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import type { Task } from "../tasks/model";
import { useNewYear } from "./NewYear";
import { completedDay } from "./model";

const colors = ["#F5BB43", "#619CFF", "#E66568", "#4DBFA7", "#A18BF3"];
const pieces = Array.from({ length: 28 }, (_, i) => ({
  side: i % 2 === 0 ? 1 : -1,
  reach: 0.1 + ((i * 13) % 29) / 50,
  rise: 50 + ((i * 39) % 118),
  spin: (i % 3 ? 1 : -1) * (310 + ((i * 77) % 360)),
  color: colors[i % colors.length],
}));

export function useDayCelebration() {
  const festive = useNewYear();
  const [burst, setBurst] = useState(0);
  const finish = useCallback(() => setBurst(0), []);
  useEffect(() => {
    if (!festive) finish();
  }, [festive, finish]);
  const celebrate = useCallback(
    (tasks: readonly Task[], id: number, timestamp: string) => {
      if (!festive || !completedDay(tasks, id, timestamp)) return;
      void AccessibilityInfo.isReduceMotionEnabled().then(
        (reduced) => {
          if (!reduced) setBurst((value) => value + 1);
        },
        () => {},
      );
    },
    [festive],
  );
  return {
    celebrate,
    confetti:
      festive && burst > 0 ? <Confetti key={burst} onFinish={finish} /> : null,
  };
}

function Confetti({ onFinish }: { onFinish: () => void }) {
  const { width, height } = useWindowDimensions();
  const time = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduced) => {
        if (reduced) onFinish();
      },
    );
    const animation = Animated.timing(time, {
      toValue: 1,
      duration: 1150,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished) onFinish();
    });
    return () => {
      subscription.remove();
      animation.stop();
    };
  }, [onFinish, time]);

  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      style={[
        StyleSheet.absoluteFill,
        {
          overflow: "hidden",
          opacity: time.interpolate({
            inputRange: [0, 0.68, 1],
            outputRange: [1, 1, 0],
          }),
        },
      ]}
    >
      {pieces.map(({ side, reach, rise, spin, color }, i) => {
        const distance = width * reach * side;
        const steps = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1];
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: side === 1 ? -7 : width,
              top: height * 0.34 + (i % 4) * 8,
              width: 5,
              height: i % 3 ? 10 : 5,
              borderRadius: i % 3 ? 1 : 3,
              backgroundColor: color,
              transform: [
                {
                  translateX: time.interpolate({
                    inputRange: [0, 0.35, 1],
                    outputRange: [0, distance * 0.68, distance],
                  }),
                },
                {
                  translateY: time.interpolate({
                    inputRange: steps,
                    outputRange: steps.map(
                      (t) => 500 * t * t - 2 * Math.sqrt(500 * rise) * t,
                    ),
                  }),
                },
                {
                  rotate: time.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", spin + "deg"],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </Animated.View>
  );
}
