import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon, type AppIconName } from "./AppIcon";
import { ui } from "./ui";

export function Metric({
  label,
  accessibilityLabel = label,
  value,
  icon,
}: {
  accessibilityLabel?: string;
  label: string;
  value: string;
  icon: AppIconName;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${accessibilityLabel}: ${value}`}
      style={[
        styles.metric,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text
          style={[styles.metricValue, { color: colors.text, flexShrink: 1 }]}
        >
          {value}
        </Text>
        <AppIcon name={icon} size={18} color={colors.accentText} />
      </View>
      <Text style={[ui.caption, { color: colors.secondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  metric: {
    flexGrow: 1,
    flexBasis: "45%",
    minWidth: 120,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 4,
  },
  metricValue: { fontSize: 22, lineHeight: 28, fontWeight: "700" },
});
