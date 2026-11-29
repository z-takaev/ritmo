import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppIcon, type AppIconName } from "../components/AppIcon";
import { useTheme } from "../theme/ThemeProvider";

const icons: Record<string, AppIconName> = {
  Tasks: "today",
  Habits: "habits",
  Goals: "goals",
  Statistics: "statistics",
};
export function MainTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.outer,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: colors.background,
        },
      ]}
    >
      <View
        style={[
          styles.panel,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {state.routes.map((route, index) => {
          const selected = state.index === index;
          const options = descriptors[route.key].options;
          const color = selected ? colors.accentText : colors.secondary;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={options.title ?? route.name}
              style={({ pressed }) => [
                styles.item,
                { opacity: pressed ? 0.65 : 1 },
              ]}
              onPress={() => {
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!selected && !event.defaultPrevented)
                  navigation.navigate(route.name, route.params);
              }}
              onLongPress={() =>
                navigation.emit({ type: "tabLongPress", target: route.key })
              }
            >
              <View
                style={[
                  styles.icon,
                  {
                    backgroundColor: selected
                      ? colors.accentSurface
                      : "transparent",
                  },
                ]}
              >
                <AppIcon name={icons[route.name]} color={color} size={18} />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  { color, fontWeight: selected ? "600" : "400" },
                ]}
              >
                {options.title ?? route.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  outer: { paddingHorizontal: 12, paddingTop: 6 },
  panel: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 22,
    padding: 4,
    maxWidth: 680,
    width: "100%",
    alignSelf: "center",
  },
  item: {
    flex: 1,
    minWidth: 0,
    minHeight: 62,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 5,
  },
  icon: {
    width: 48,
    height: 32,
    borderRadius: 16,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 11, lineHeight: 14, textAlign: "center" },
});
