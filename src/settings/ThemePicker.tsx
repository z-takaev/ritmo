import { ChoiceGroup } from "../components/controls";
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
  return (
    <ChoiceGroup
      label="Тема приложения"
      options={themes}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
