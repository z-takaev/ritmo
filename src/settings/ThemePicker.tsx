import { Pressable, ScrollView, Text, useWindowDimensions } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import type { ThemePreference } from "./repository";
export function ThemePicker({
  value,
  disabled,
  onChange,
}: {
  value: ThemePreference;
  disabled: boolean;
  onChange: (theme: ThemePreference) => void;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, gap: 4 }}
    >
      {(["system", "light", "dark"] as const).map((theme, index) => (
        <Pressable
          key={theme}
          accessibilityRole="radio"
          accessibilityLabel={["Системная", "Светлая", "Тёмная"][index]}
          accessibilityState={{ checked: theme === value, disabled }}
          disabled={disabled}
          onPress={() => onChange(theme)}
          style={({ pressed }) => ({
            flex: 1,
            minWidth: 76 * fontScale,
            minHeight: 48,
            paddingHorizontal: 4,
            paddingVertical: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme === value ? colors.accentText : "transparent",
            backgroundColor: colors.accentSurface,
            alignItems: "center",
            justifyContent: "center",
            opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
          })}
        >
          <Text
            style={{
              color: colors.accentText,
              fontSize: 13,
              fontWeight: "600",
            }}
          >
            {["Системная", "Светлая", "Тёмная"][index]}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
