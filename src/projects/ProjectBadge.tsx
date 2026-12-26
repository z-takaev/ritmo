import { Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "../components/AppIcon";
export function ProjectBadge({
  compact = false,
  title,
  color,
}: {
  compact?: boolean;
  title: string;
  color: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: compact ? 4 : 6,
        flexShrink: 1,
        minWidth: 0,
      }}
    >
      <AppIcon name="projects" color={color} size={compact ? 14 : 16} />
      <Text
        numberOfLines={1}
        style={{
          color: colors.secondary,
          fontSize: compact ? 13 : 14,
          lineHeight: compact ? 17 : 20,
          flexShrink: 1,
        }}
      >
        {title}
      </Text>
    </View>
  );
}
