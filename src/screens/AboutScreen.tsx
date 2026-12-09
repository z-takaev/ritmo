import { Image, ScrollView, StyleSheet, Text } from "react-native";
import { useTour } from "../onboarding/TourProvider";
import app from "../../app.json";
import { Button, Screen, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";

export function AboutScreen() {
  const { start } = useTour();
  const { colors } = useTheme();
  return (
    <Screen top={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Image
          source={require("../../assets/ritmo-icon.png")}
          accessibilityLabel="Логотип Ritmo"
          style={styles.logo}
        />
        <Text
          accessibilityRole="header"
          style={[ui.title, { color: colors.text }]}
        >
          {app.expo.name}
        </Text>
        <Text style={[ui.body, { color: colors.secondary }]}>
          Версия {app.expo.version}
        </Text>
        <Button label="Знакомство с Ritmo" onPress={start} />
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
  logo: { width: 112, height: 112, borderRadius: 28, marginBottom: 8 },
});
