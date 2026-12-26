import { RitmoMark } from "../components/RitmoMark";
import { ScrollView, StyleSheet, Text } from "react-native";
import app from "../../app.json";
import { Screen, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";

export function AboutScreen() {
  const { colors } = useTheme();
  return (
    <Screen top={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <RitmoMark size={80} />
        <Text
          accessibilityRole="header"
          style={[ui.title, { color: colors.text }]}
        >
          {app.expo.name}
        </Text>
        <Text style={[ui.caption, { color: colors.secondary }]}>
          Версия {app.expo.version}
        </Text>
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
});
