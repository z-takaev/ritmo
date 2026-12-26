import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { control, spacing } from "../theme/tokens";
import { useTheme } from "../theme/ThemeProvider";

export function FormChip({
  children,
  compact = false,
  paddingHorizontal,
  onLongPress,
  accessibilityLabel,
  onPress,
  disabled,
  selected,
  expanded,
  accessibilityRole = "button",
}: PropsWithChildren<{
  compact?: boolean;
  paddingHorizontal?: number;
  onLongPress?: () => void;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  expanded?: boolean;
  accessibilityRole?: "button" | "radio" | "checkbox";
}>) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      aria-checked={accessibilityRole !== "button" ? selected : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{
        disabled,
        selected,
        expanded,
        ...(accessibilityRole !== "button" ? { checked: selected } : {}),
      }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.touch,
        { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      <View
        style={[
          styles.surface,
          compact && styles.compactSurface,
          paddingHorizontal !== undefined && { paddingHorizontal },
          {
            backgroundColor:
              selected || expanded ? colors.accentSurface : colors.background,
            borderColor: expanded ? colors.accentText : "transparent",
          },
        ]}
      >
        {children}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: {
    minHeight: control.touch,
    minWidth: control.touch,
    maxWidth: "100%",
    justifyContent: "center",
  },
  compactSurface: { paddingHorizontal: 3, gap: 3 },
  surface: {
    minHeight: control.compact,
    marginHorizontal: 3,
    paddingHorizontal: 8,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
});
