import { useEffect } from "react";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withDelay,
  Easing,
  withTiming,
} from "react-native-reanimated";
import { useReducedNavigationMotion } from "../navigation/motion";
import { useIsFocused } from "@react-navigation/native";
import { Pressable, StyleSheet, View } from "react-native";

import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "./AppIcon";

export function FloatingAddButton({
  onPress,
  label,
  disabled,
}: {
  onPress: () => void;
  label: string;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const reducedMotion = useReducedNavigationMotion();
  const focused = useIsFocused();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!reducedMotion && focused && !disabled)
      progress.value = withRepeat(
        withDelay(
          500,
          withTiming(1, { duration: 1800, easing: Easing.linear }),
        ),
        -1,
        false,
      );
    else {
      cancelAnimation(progress);
      progress.value = 0;
    }
    return () => cancelAnimation(progress);
  }, [reducedMotion, focused, disabled, progress]);
  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + progress.value * 0.55 }],
    opacity: progress.value === 0 ? 0 : (1 - progress.value) * 0.5,
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            backgroundColor: colors.accentText,
            borderColor: colors.accentText,
          },
          haloStyle,
        ]}
      />
      <View
        pointerEvents="none"
        style={[styles.surface, { backgroundColor: colors.accentText }]}
      >
        <AppIcon name="add" size={30} color={colors.background} />
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: {
    position: "absolute",
    bottom: 16,
    right: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    position: "absolute",
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
  },
  surface: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
});
