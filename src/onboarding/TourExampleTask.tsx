import { Text, View } from "react-native";
import { TourTarget } from "./TourTarget";
import { useTheme } from "../theme/ThemeProvider";
import { ui } from "../components/ui";
import { AppIcon } from "../components/AppIcon";

export function TourExampleTask() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        borderRadius: 14,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        flexDirection: "row",
        alignItems: "center",
        padding: 8,
        gap: 8,
      }}
    >
      <TourTarget
        id="task-complete"
        style={{
          width: 48,
          minHeight: 48,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 23,
            height: 23,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: colors.secondary,
          }}
        />
      </TourTarget>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[ui.body, { color: colors.text }]}>
          Прочитать 10 страниц
        </Text>
        <Text style={[ui.caption, { color: colors.secondary }]}>
          Пример · не сохраняется
        </Text>
      </View>
      <AppIcon name="text" color={colors.secondary} size={18} />
    </View>
  );
}
