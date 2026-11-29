import { AppIcon } from "../components/AppIcon";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SettingsButton } from "../components/SettingsButton";
import { useTheme } from "../theme/ThemeProvider";
export function MainHeader({
  title,
  onSettings,
  onAllTasks,
}: {
  title: string;
  onSettings: () => void;
  onAllTasks?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ backgroundColor: colors.background }}
    >
      <View style={styles.row}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          {title}
        </Text>
        {onAllTasks && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Все задачи"
            onPress={onAllTasks}
            style={({ pressed }) => [
              styles.allTasks,
              {
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <AppIcon name="tasks" size={22} color={colors.text} />
          </Pressable>
        )}
        <SettingsButton onPress={onSettings} />
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
  },
  allTasks: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 22,
    fontWeight: "700",
    paddingVertical: 8,
  },
});
