import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";

export type SnowOrigin = { x: number; y: number; width: number };

const steps = [0, 0.08, 0.16, 0.25, 0.36, 0.5, 0.65, 0.82, 1];

export function FallingSnow({
  origins,
  onFinish,
}: {
  origins: SnowOrigin[];
  onFinish: () => void;
}) {
  const { height } = useWindowDimensions();
  const { isDark } = useTheme();
  const [playing, setPlaying] = useState(false);
  const time = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduced) => {
        if (reduced) onFinish();
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (reduced) => {
        if (!active) return;
        if (reduced) onFinish();
        else setPlaying(true);
      },
      () => {
        if (active) onFinish();
      },
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, [onFinish]);
  useEffect(() => {
    if (!playing) return;
    const fall = Animated.timing(time, {
      toValue: 1,
      duration: 1050,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    });
    fall.start(({ finished }) => {
      if (finished) onFinish();
    });
    return () => fall.stop();
  }, [time, onFinish, playing]);

  if (!playing) return null;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
    >
      {origins.flatMap(({ x, y, width }, source) =>
        Array.from({ length: 14 }, (_, index) => {
          const seed = source * 17 + index;
          const fine = index % 2 === 1;
          const size = fine ? 2 + (seed % 3) : 4 + (seed % 4);
          const length = fine ? size : size * (1.1 + (seed % 3) * 0.15);
          const fraction = (index + 0.5) / 14;
          const drift = (fraction - 0.5) * 112 + Math.sin(seed * 13) * 40;
          const lift = 45 + ((seed * 37) % 120);
          const distance = height * (fine ? 0.8 : 1.15) + (seed % 5) * 52;
          return (
            <Animated.View
              key={seed}
              style={{
                position: "absolute",
                left: x + width * fraction - length / 2,
                top: y - size / 2,
                width: length,
                height: size,
                borderRadius: size / 2,
                borderTopLeftRadius: fine ? size / 2 : size / 4,
                backgroundColor: isDark
                  ? "#D5EEFF"
                  : fine
                    ? "#B8DBF6"
                    : "#E3F4FF",
                borderWidth: isDark || fine ? 0 : 0.6,
                borderColor: "#A3CDED",
                opacity: time.interpolate({
                  inputRange: [0, fine ? 0.45 : 0.7, 1],
                  outputRange: [1, 1, 0],
                }),
                transform: [
                  {
                    translateX: time.interpolate({
                      inputRange: [0, 0.3, 1],
                      outputRange: [0, drift * 0.55, drift],
                    }),
                  },
                  {
                    translateY: time.interpolate({
                      inputRange: steps,
                      outputRange: steps.map(
                        (t) => distance * t * t - lift * t,
                      ),
                    }),
                  },
                  {
                    rotate: time.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", drift * 6 + "deg"],
                    }),
                  },
                ],
              }}
            />
          );
        }),
      )}
    </View>
  );
}
