import { Text } from "react-native";
import { Segments } from "../components/Segments";
import { useTheme } from "../theme/ThemeProvider";
import { typography } from "../theme/tokens";
import type { ThemePreference } from "./repository";

const themes = [
  { value: "system", label: "Системная" },
  { value: "light", label: "Светлая" },
  { value: "dark", label: "Тёмная" },
] as const;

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
  return (
    <Segments
      label="Тема приложения"
      options={themes.map((item) => {
        const color =
          item.value === value ? colors.accentText : colors.secondary;
        return {
          ...item,
          content: (
            <Text
              style={[
                typography.chip,
                { color, textAlign: "center", flexShrink: 1 },
              ]}
            >
              {item.label}
            </Text>
          ),
        };
      })}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
