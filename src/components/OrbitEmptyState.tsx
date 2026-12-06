import { useIsFocused } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import { useReducedNavigationMotion } from "../navigation/motion";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "./AppIcon";
import { ui } from "./ui";

const orbitRadius = 58;
const circumference = 2 * Math.PI * orbitRadius;
const trail = Array.from({ length: 12 }, (_, index) => index);

export function OrbitEmptyState({
  title,
  description,
  label,
  disabled = false,
  onPress,
}: {
  title: string;
  description: string;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const focused = useIsFocused();
  const reducedMotion = useReducedNavigationMotion();
  const [appActive, setAppActive] = useState(
    AppState.currentState === "active",
  );
  const rotation = useSharedValue(0);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setAppActive(state === "active");
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    rotation.value = 0;
    if (focused && appActive && !reducedMotion && !disabled) {
      rotation.value = withRepeat(
        withTiming(360, { duration: 6500, easing: Easing.linear }),
        -1,
        false,
      );
    }
    return () => cancelAnimation(rotation);
  }, [appActive, disabled, focused, reducedMotion, rotation]);

  const orbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value - 45}deg` }],
  }));

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Открывает панель создания"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          { opacity: disabled ? 0.5 : pressed ? 0.65 : 1 },
        ]}
      >
        <View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.decoration}
        >
          <Svg width={144} height={144} style={styles.orbit}>
            <Circle
              cx={72}
              cy={72}
              r={orbitRadius}
              fill="none"
              stroke={colors.accent}
              strokeOpacity={0.3}
              strokeWidth={1.2}
              strokeDasharray={`${circumference - 22} 22`}
              rotation={40}
              origin="72, 72"
            />
          </Svg>
          <Animated.View style={[styles.orbit, orbitStyle]}>
            <Svg width={144} height={144}>
              {trail.map((index) => (
                <Circle
                  key={index}
                  cx={72}
                  cy={72}
                  r={orbitRadius}
                  fill="none"
                  stroke={colors.accent}
                  strokeWidth={2}
                  strokeOpacity={0.7 * (1 - index / trail.length)}
                  strokeDasharray={`5.2 ${circumference - 5.2}`}
                  rotation={-(index + 1) * 5}
                  origin="72, 72"
                />
              ))}
              <Circle cx={130} cy={72} r={4} fill={colors.accent} />
            </Svg>
          </Animated.View>
          <View
            style={[styles.surface, { backgroundColor: colors.accentSurface }]}
          >
            <AppIcon name="add" size={32} color={colors.accentText} />
          </View>
        </View>
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[ui.sectionTitle, styles.title, { color: colors.text }]}
      >
        {title}
      </Text>
      <Text style={[ui.body, styles.description, { color: colors.secondary }]}>
        {description}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    minHeight: 280,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 32,
    gap: 12,
  },
  button: { width: 144, height: 144, borderRadius: 72, marginBottom: 8 },
  decoration: { flex: 1, alignItems: "center", justifyContent: "center" },
  orbit: { position: "absolute", width: 144, height: 144 },
  surface: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { textAlign: "center", maxWidth: 320 },
  description: { textAlign: "center", maxWidth: 300 },
});
