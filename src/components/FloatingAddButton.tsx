import { TouchHint } from "../help/TouchHint";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useReducedNavigationMotion } from "../navigation/motion";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";
import type { RootStackParams } from "../navigation/types";
import { useSettings } from "../settings/SettingsProvider";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "./AppIcon";
import { useTourAnchor } from "../onboarding/TourTarget";
import type { TourTargetId } from "../onboarding/steps";

export function FloatingAddButton({
  onPress,
  onVoicePress,
  label,
  disabled,
  tourTarget,
  aboveTabs = true,
}: {
  onPress: () => void;
  onVoicePress?: () => void;
  label: string;
  disabled?: boolean;
  tourTarget?: TourTargetId;
  aboveTabs?: boolean;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { addMode, bottomTabs } = useSettings();
  const voice = !!onVoicePress && addMode === "voice";
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedNavigationMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const target =
    disabled || reduced ? 1 : pressed ? 0.95 : focused || hovered ? 1.04 : 1;
  useEffect(() => {
    if (reduced || disabled) {
      scale.setValue(1);
      return;
    }
    const animation = Animated.timing(scale, {
      toValue: target,
      duration: 130,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [target, scale, reduced, disabled]);
  const tourRef = useTourAnchor(tourTarget);
  return (
    <Pressable
      ref={tourRef}
      collapsable={false}
      testID={tourTarget ? `tour-target-${tourTarget}` : undefined}
      accessibilityRole="button"
      accessibilityLabel={voice ? `${label} голосом` : label}
      accessibilityHint={
        onVoicePress
          ? "Удерживайте, чтобы выбрать текстовый или голосовой режим"
          : undefined
      }
      delayLongPress={500}
      onLongPress={
        onVoicePress ? () => navigation.navigate("AddMode") : undefined
      }
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={voice ? onVoicePress : onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        styles.button,
        aboveTabs && bottomTabs.length > 0 && { bottom: 2 },
        {
          opacity: disabled ? 0.5 : 1,
          borderColor: focused ? colors.accent : colors.background,
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.surface,
          { backgroundColor: colors.accentText, transform: [{ scale }] },
        ]}
      >
        <AppIcon
          name={voice ? "microphone" : "add"}
          size={voice ? 26 : 27}
          color={colors.surface}
        />
      </Animated.View>
          <TouchHint target="add"/>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: {
    position: "absolute",
    bottom: 12,
    right: 12,
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  surface: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0px 4px 12px #16346630",
  },
});
