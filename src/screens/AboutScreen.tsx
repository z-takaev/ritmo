import { Image, StyleSheet, Text, View } from "react-native";
import app from "../../app.json";
import { Screen, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";

export function AboutScreen() {
  const { colors } = useTheme();
  return (
    <Screen top={false}>
      <View style={styles.content}>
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
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  logo: { width: 112, height: 112, borderRadius: 28, marginBottom: 8 },
});
