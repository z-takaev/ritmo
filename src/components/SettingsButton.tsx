import { Pressable } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "./AppIcon";
export function SettingsButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Настройки приложения"
      onPress={onPress}
      style={({ pressed }) => ({
        width: 48,
        minHeight: 48,
        marginRight: 8,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <AppIcon name="settings" size={22} color={colors.text} />
    </Pressable>
  );
}
