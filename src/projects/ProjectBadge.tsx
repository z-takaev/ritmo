import { Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "../components/AppIcon";
export function ProjectBadge({
  title,
  color,
}: {
  title: string;
  color: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flexShrink: 1,
        minWidth: 0,
      }}
    >
      <AppIcon name="projects" color={color} size={16} />
      <Text
        numberOfLines={1}
        style={{
          color: colors.secondary,
          fontSize: 14,
          lineHeight: 20,
          flexShrink: 1,
        }}
      >
        {title}
      </Text>
    </View>
  );
}
