import { Segments } from "../components/Segments";
import { useTheme } from "../theme/ThemeProvider";
import { Text } from "react-native";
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
      options={themes.map((item) => ({
        ...item,
        content: (
          <Text
            style={{
              flexShrink: 1,
              textAlign: "center",
              fontSize: 13,
              fontWeight: "500",
              color:
                item.value === value ? colors.accentText : colors.secondary,
            }}
          >
            {item.label}
          </Text>
        ),
      }))}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
