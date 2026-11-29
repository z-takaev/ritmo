import { Text, View } from "react-native";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { useReminders } from "./RemindersProvider";
export function ReminderStatus({ onSettings }: { onSettings: () => void }) {
  const { error } = useReminders();
  const { colors } = useTheme();
  if (!error) return null;
  return (
    <View style={ui.stack}>
      <Text
        accessibilityRole="alert"
        style={[ui.caption, { color: colors.danger }]}
      >
        {error}
      </Text>
      <Button label="Настроить напоминания" onPress={onSettings} />
    </View>
  );
}
