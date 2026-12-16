import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { control } from "../theme/tokens";

export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { value: T; label: string; content: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.12;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[
        styles.track,
        {
          backgroundColor: colors.background,
          flexDirection: stacked ? "column" : "row",
        },
      ]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.touch,
              !stacked && { flex: 1 },
              { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
            ]}
          >
            <View
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.segment,
                selected && {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              {option.content}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  track: { borderRadius: 14, paddingHorizontal: 4 },
  touch: { minHeight: control.touch, paddingVertical: 4 },
  segment: {
    flexGrow: 1,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    paddingHorizontal: 2,
    flexDirection: "row",
    gap: 6,
  },
});
