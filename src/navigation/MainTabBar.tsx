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
  return (
    <TabBarContent
      routes={state.routes}
      index={state.index}
      onPress={(route) => {
        const event = navigation.emit({
          type: "tabPress",
          target: route.key,
          canPreventDefault: true,
        });
        if (
          state.routes[state.index].key !== route.key &&
          !event.defaultPrevented
        )
          navigation.navigate(route.name, route.params);
      }}
      onLongPress={(route) =>
        navigation.emit({ type: "tabLongPress", target: route.key })
      }
      title={(route) => descriptors[route.key].options.title}
    />
  );
}

type TabRoute = BottomTabBarProps["state"]["routes"][number];

export function TabBarContent({
  routes,
  index,
  onPress,
  onLongPress,
  title,
}: {
  routes: readonly TabRoute[];
  index: number;
  onPress?: (route: TabRoute) => void;
  onLongPress?: (route: TabRoute) => void;
  title?: (route: TabRoute) => string | undefined;
}) {
  const { colors } = useTheme();
  const { bottomTabs } = useSettings();
  const insets = useSafeAreaInsets();
  const systemReducedMotion = useReducedNavigationMotion();
  const tour = useOptionalTour();
  const reducedMotion = systemReducedMotion || tour?.step != null;
  const [layouts, setLayouts] = useState<Record<string, LayoutRectangle>>({});
  const activeRoute = routes[index];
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
    // Используем часть внутреннего поля панели, не меняя зоны нажатия вкладок.
    const extra = bottomTabs.length > 1 ? 3 : 0;
    indicatorX.set(withTiming(selectedLayout.x - extra, config));
    indicatorWidth.set(withTiming(selectedLayout.width + 2 * extra, config));
    indicatorReady.current = true;
  }, [
    selectedLayout,
    bottomTabs.length,
    reducedMotion,
    indicatorX,
    indicatorWidth,
  ]);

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
      <View style={[styles.panel, { backgroundColor: colors.surface }]}>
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
            .map((name) => routes.find((route) => route.name === name)!)
            .map((route) => {
              const selected = selectedRoute.key === route.key;
              const item = navigationItems.find(
                (item) => item.name === route.name,
              )!;
              const label =
                "tabTitle" in item
                  ? item.tabTitle
                  : (title?.(route) ?? item.title);
              const color = selected ? colors.accentText : colors.secondary;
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
                    onPress={() => onPress?.(route)}
                    onLongPress={() => onLongPress?.(route)}
                  >
                    <View style={styles.icon}>
                      <AppIcon name={item.icon} size={21} color={color} />
                    </View>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      maxFontSizeMultiplier={1.2}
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
  outer: { paddingHorizontal: 12, paddingTop: 8 },
  panel: {
    flexDirection: "row",
    boxShadow: "0px 2px 10px #0f274309",
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 6,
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
  anchor: { flexBasis: 0, flexGrow: 1, flexShrink: 1, minWidth: 48 },
  item: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 48,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingTop: 4,
    paddingBottom: 6,
    paddingHorizontal: 2,
    borderRadius: 999,
  },
  icon: {
    width: 21,
    height: 21,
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
