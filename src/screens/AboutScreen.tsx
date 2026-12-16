import { RitmoMark } from "../components/RitmoMark";
import { ScrollView, StyleSheet, Text } from "react-native";
import { useOptionalTour } from "../onboarding/TourProvider";
import app from "../../app.json";
import { Button, Screen, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";

export function AboutScreen() {
  const tour = useOptionalTour();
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
        {tour && (
          <Button
            tone="primary"
            label="Знакомство с Ritmo"
            onPress={tour.start}
          />
        )}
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
