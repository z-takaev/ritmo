import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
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
}: {
  onPress: () => void;
  onVoicePress?: () => void;
  label: string;
  disabled?: boolean;
  tourTarget?: TourTargetId;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { addMode } = useSettings();
  const voice = !!onVoicePress && addMode === "voice";
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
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
      style={({ pressed }) => [
        styles.button,
        {
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          borderColor: focused ? colors.accent : "transparent",
        },
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.surface, { backgroundColor: colors.accentText }]}
      >
        <AppIcon
          name={voice ? "microphone" : "add"}
          size={voice ? 26 : 30}
          color={colors.background}
        />
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: {
    position: "absolute",
    bottom: 14,
    right: 14,
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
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
