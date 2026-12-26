import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon, type AppIconName } from "./AppIcon";
import { Button, ui } from "./ui";
import { ChristmasTree } from "../newYear/Decorations";
import { useNewYear } from "../newYear/NewYear";

export function EmptyList({
  icon,
  taskList = false,
  title,
  description,
  label,
  disabled,
  onPress,
}: {
  icon: AppIconName;
  taskList?: boolean;
  title: string;
  description?: string;
  label?: string;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const festive = useNewYear();
  return (
    <View style={styles.container}>
      {taskList && festive ? (
        <ChristmasTree />
      ) : (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.symbol, { backgroundColor: colors.accentSurface }]}
        >
          <AppIcon name={icon} size={30} color={colors.accentText} />
        </View>
      )}
      <Text
        accessibilityRole="header"
        style={[ui.sectionTitle, styles.text, { color: colors.text }]}
      >
        {title}
      </Text>
      {description && (
        <Text style={[ui.caption, styles.text, { color: colors.secondary }]}>
          {description}
        </Text>
      )}
      {label && onPress && (
        <Button
          label={label}
          disabled={disabled}
          onPress={onPress}
          style={{
            marginTop: 6,
            backgroundColor: colors.accentSurface,
            borderColor: "transparent",
          }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingVertical: 32,
    gap: 8,
  },
  symbol: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  text: { textAlign: "center", maxWidth: 300 },
});
