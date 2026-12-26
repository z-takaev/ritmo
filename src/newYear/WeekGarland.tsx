import { useIsFocused } from "@react-navigation/native";
import { memo, useEffect, useId, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { useReducedNavigationMotion } from "../navigation/motion";
import { useTheme } from "../theme/ThemeProvider";
import { decorative } from "./Decorations";

const palette = [
  "gold",
  "blue",
  "coral",
  "mint",
  "gold",
  "coral",
  "blue",
  "gold",
  "mint",
  "coral",
  "gold",
  "blue",
] as const;

// Лампочки и их ореолы привязаны к одним точкам трёх дуг провода.
const bulbs = palette.map((name, index) => {
  const t = ((index % 4) + 0.5) / 4;
  const x = 12.5 + index * 25;
  const y = 11 + 40 * t * (1 - t);
  const tilt = (0.5 - t) * 32;
  return { name, transform: `translate(${x} ${y}) rotate(${tilt})` };
});
const canvas = {
  width: "100%",
  height: 39,
  viewBox: "0 0 300 39",
  preserveAspectRatio: "none",
} as const;

export const WeekGarland = memo(function WeekGarland() {
  const { isDark } = useTheme();
  const id = useId();
  const wire = isDark ? "#7994AE" : "#809AB6";
  const colors = isDark
    ? { gold: "#FFD16B", coral: "#FF8D89", blue: "#82CFFF", mint: "#6EE5C5" }
    : { gold: "#FFB327", coral: "#FF7376", blue: "#58AFFF", mint: "#38C9A6" };
  const focused = useIsFocused();
  const reduced = useReducedNavigationMotion();
  const phase = useRef(new Animated.Value(0)).current;
  const animate = focused && !reduced;
  useEffect(() => {
    if (!animate) return;
    const fade = (toValue: number) =>
      Animated.timing(phase, {
        toValue,
        duration: 2200,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
        isInteraction: false,
      });
    const cycle = Animated.loop(Animated.sequence([fade(1), fade(0)]));
    cycle.start();
    return () => cycle.stop();
  }, [animate, phase]);

  return (
    <View {...decorative} style={styles.garland}>
      {[0, 1].map((group) => (
        <Animated.View
          key={group}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: animate
                ? phase.interpolate({
                    inputRange: [0, 1],
                    outputRange: group === 0 ? [1, 0.35] : [0.35, 1],
                  })
                : 0.85,
            },
          ]}
        >
          <Svg {...canvas}>
            <Defs>
              {Object.entries(colors).map(([name, color]) => (
                <RadialGradient key={name} id={id + group + name}>
                  <Stop offset="0" stopColor={color} stopOpacity={0.95} />
                  <Stop offset="0.5" stopColor={color} stopOpacity={0.35} />
                  <Stop offset="1" stopColor={color} stopOpacity={0} />
                </RadialGradient>
              ))}
            </Defs>
            {bulbs.map(
              ({ name, transform }, index) =>
                index % 2 === group && (
                  <Circle
                    key={index}
                    transform={transform}
                    cy={6}
                    r={12}
                    fill={`url(#${id + group + name})`}
                  />
                ),
            )}
          </Svg>
        </Animated.View>
      ))}
      <Svg {...canvas} style={{ position: "relative" }}>
        <Path
          d="M1 2 Q3 11 12.5 15.375 Q56.25 28.5 100 11 Q150 31 200 11 Q243.75 28.5 287.5 15.375 Q297 11 299 2"
          fill="none"
          stroke={wire}
          strokeWidth={1.2}
          strokeLinecap="round"
        />
        {bulbs.map(({ name, transform }, index) => (
          <G key={index} transform={transform}>
            <Path
              d="M0 0V3"
              stroke={wire}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
            <Path
              d="M-2 2.5H2Q3.4 4 3.4 6A3.4 3.4 0 0 1 -3.4 6Q-3.4 4 -2 2.5Z"
              fill={colors[name]}
            />
            <Circle cx={-0.8} cy={5.5} r={1.35} fill="#FFFCE7" />
          </G>
        ))}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  // Верхние 12 dp провода скрываются за скруглённым краем карточки.
  garland: { marginHorizontal: 4, marginTop: -12, marginBottom: -5 },
});
