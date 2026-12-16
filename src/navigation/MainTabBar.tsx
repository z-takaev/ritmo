import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { TourTarget } from "../onboarding/TourTarget";
import { useOptionalTour } from "../onboarding/TourContext";
import type { MainRouteName } from "./items";
import { AppIcon } from "../components/AppIcon";
import { useSettings } from "../settings/SettingsProvider";
import { navigationItems } from "./items";
import { useTheme } from "../theme/ThemeProvider";
import { tabIndicatorDuration, useReducedNavigationMotion } from "./motion";

export function MainTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { colors } = useTheme();
  const { bottomTabs } = useSettings();
  const insets = useSafeAreaInsets();
  const systemReducedMotion = useReducedNavigationMotion();
  const tour = useOptionalTour();
  const reducedMotion = systemReducedMotion || tour?.step != null;
  const [layouts, setLayouts] = useState<Record<string, LayoutRectangle>>({});
  const activeRoute = state.routes[state.index];
  const selectedRoute = activeRoute;
  const selectedLayout = bottomTabs.some((name) => name === selectedRoute.name)
    ? layouts[selectedRoute.key]
    : undefined;
  const indicatorReady = useRef(false);
  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);

  useEffect(() => {
    if (!selectedLayout) return;
    const config = {
      duration:
        reducedMotion || !indicatorReady.current ? 0 : tabIndicatorDuration,
      easing: Easing.out(Easing.cubic),
    };
    indicatorX.set(withTiming(selectedLayout.x, config));
    indicatorWidth.set(withTiming(selectedLayout.width, config));
    indicatorReady.current = true;
  }, [selectedLayout, reducedMotion, indicatorX, indicatorWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: indicatorWidth.get(),
    transform: [{ translateX: indicatorX.get() }],
  }));

  if (!bottomTabs.length) return null;

  return (
    <View
      style={[
        styles.outer,
        {
          paddingBottom: Math.max(insets.bottom, 12),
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
        <View style={styles.items}>
          {selectedLayout && (
            <Animated.View
              pointerEvents="none"
              accessible={false}
              style={[
                styles.indicator,
                {
                  top: selectedLayout.y,
                  height: selectedLayout.height,
                  backgroundColor: colors.accentSurface,
                },
                indicatorStyle,
              ]}
            />
          )}
          {bottomTabs
            .map((name) => state.routes.find((route) => route.name === name)!)
            .map((route) => {
              const selected = selectedRoute.key === route.key;
              const options = descriptors[route.key].options;
              const item = navigationItems.find(
                (item) => item.name === route.name,
              )!;
              const label =
                "tabTitle" in item
                  ? item.tabTitle
                  : (options.title ?? route.name);
              const color = selected ? colors.accentText : colors.text;
              return (
                <TourTarget
                  key={route.key}
                  id={`tab-${route.name as MainRouteName}`}
                  style={styles.anchor}
                  onLayout={({ nativeEvent: { layout } }) => {
                    setLayouts((previous) => {
                      const current = previous[route.key];
                      if (
                        current &&
                        current.x === layout.x &&
                        current.y === layout.y &&
                        current.width === layout.width &&
                        current.height === layout.height
                      )
                        return previous;
                      return { ...previous, [route.key]: layout };
                    });
                  }}
                >
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    accessibilityLabel={item.title}
                    style={({ pressed }) => [
                      styles.item,
                      {
                        opacity: pressed ? 0.65 : 1,
                      },
                    ]}
                    onPress={() => {
                      const event = navigation.emit({
                        type: "tabPress",
                        target: route.key,
                        canPreventDefault: true,
                      });
                      if (
                        activeRoute.key !== route.key &&
                        !event.defaultPrevented
                      )
                        navigation.navigate(route.name, route.params);
                    }}
                    onLongPress={() =>
                      navigation.emit({
                        type: "tabLongPress",
                        target: route.key,
                      })
                    }
                  >
                    <View style={styles.icon}>
                      <AppIcon
                        name={
                          navigationItems.find(
                            (item) => item.name === route.name,
                          )!.icon
                        }
                        color={color}
                        size={23}
                      />
                    </View>
                    <Text
                      numberOfLines={route.name === "Matrix" ? 1 : undefined}
                      style={[
                        styles.label,
                        { color, fontWeight: selected ? "600" : "400" },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                </TourTarget>
              );
            })}
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  outer: { paddingHorizontal: 16, paddingTop: 8 },
  panel: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 999,
    padding: 4,
    maxWidth: 680,
    width: "100%",
    alignSelf: "center",
  },
  indicator: {
    position: "absolute",
    left: 0,
    borderRadius: 999,
  },
  items: { flex: 1, flexDirection: "row" },
  anchor: { flexGrow: 1, flexShrink: 1, minWidth: 48 },
  item: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 48,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  icon: {
    width: 28,
    height: 28,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    maxWidth: "100%",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlign: "center",
  },
});
