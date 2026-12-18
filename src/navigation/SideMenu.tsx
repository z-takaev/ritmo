import { useNotifications } from "../notifications/NotificationsProvider";
import { useSettings } from "../settings/SettingsProvider";
import { BlurTargetView } from "expo-blur";
import {
  createContext,
  type PropsWithChildren,
  type ComponentRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useMemo,
  useState,
} from "react";
import {
  Animated,
  BackHandler,
  Easing,
  Pressable,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppIcon } from "../components/AppIcon";
import { PanelBackdrop } from "../components/PanelBackdrop";
import { useTheme } from "../theme/ThemeProvider";
import { useReducedNavigationMotion } from "./motion";

import { sideMenuItems, type MainRouteName } from "./items";

const SideMenuContext = createContext<(section?: string) => void>(() => {});
export const useSideMenu = () => useContext(SideMenuContext);

export function SideMenuProvider({
  children,
  onNavigate,
  onHelp,
  onAbout,
  onSearch,
  onNotifications,
}: PropsWithChildren<{
  onNavigate: (screen: MainRouteName) => void;
  onHelp: () => void;
  onAbout: () => void;
  onSearch: () => void;
  onNotifications: () => void;
}>) {
  const { colors } = useTheme();
  const { unread } = useNotifications();
  const { sideMenu } = useSettings();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(328, width - 40);
  const reducedMotion = useReducedNavigationMotion();
  const target = useRef<ComponentRef<typeof View>>(null);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const [activeSection, setActiveSection] = useState<string>();
  const openMenu = useCallback((section?: string) => {
    setActiveSection(section);
    setVisible(true);
    setOpen(true);
  }, []);
  const closeMenu = useCallback(() => setOpen(false), []);
  const swipe = useMemo(() => {
    const restore = () =>
      Animated.timing(progress, {
        toValue: 1,
        duration: reducedMotion ? 0 : 160,
        useNativeDriver: true,
      }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        open &&
        gesture.dx < -12 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderGrant: () => progress.stopAnimation(),
      onPanResponderMove: (_, gesture) =>
        progress.setValue(
          Math.max(0, Math.min(1, 1 + gesture.dx / panelWidth)),
        ),
      onPanResponderRelease: (_, gesture) => {
        if (
          gesture.dx < -panelWidth * 0.25 ||
          (gesture.dx < -20 && gesture.vx < -0.5)
        )
          closeMenu();
        else restore();
      },
      onPanResponderTerminate: restore,
      onPanResponderTerminationRequest: () => false,
    });
  }, [open, progress, panelWidth, reducedMotion, closeMenu]);

  useEffect(() => {
    const transition = Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: reducedMotion ? 0 : 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    transition.start(({ finished }) => {
      if (finished && !open) setVisible(false);
    });
    return () => transition.stop();
  }, [open, progress, reducedMotion]);

  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        closeMenu();
        return true;
      },
    );
    return () => subscription.remove();
  }, [visible, closeMenu]);

  return (
    <SideMenuContext.Provider value={openMenu}>
      <View style={styles.root}>
        <BlurTargetView
          ref={target}
          style={styles.root}
          pointerEvents={visible ? "none" : "auto"}
          accessibilityElementsHidden={visible}
          importantForAccessibility={visible ? "no-hide-descendants" : "auto"}
        >
          {children}
        </BlurTargetView>
        {visible && (
          <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
            <Animated.View
              style={[StyleSheet.absoluteFill, { opacity: progress }]}
            >
              <PanelBackdrop
                target={target}
                accessibilityLabel="Закрыть меню"
                onClose={closeMenu}
              />
            </Animated.View>
            <Animated.View
              {...swipe.panHandlers}
              style={[
                styles.panel,
                {
                  width: panelWidth,
                  paddingTop: insets.top,
                  paddingBottom: insets.bottom,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  transform: [
                    {
                      translateX: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-panelWidth, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={[styles.header, { borderColor: colors.border }]}>
                <Text
                  accessibilityRole="header"
                  style={[styles.title, { color: colors.text }]}
                >
                  Ritmo
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    unread
                      ? `Уведомления, непросмотренных: ${unread}`
                      : "Уведомления"
                  }
                  onPress={() => {
                    closeMenu();
                    onNotifications();
                  }}
                  style={({ pressed }) => [
                    styles.iconButton,
                    { opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <View style={{ width: 21, height: 21 }}>
                    <AppIcon name="bell" size={21} color={colors.secondary} />
                    {unread > 0 && (
                      <View
                        style={{
                          position: "absolute",
                          top: 2,
                          right: 2,
                          width: 7,
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: colors.notificationBadge,
                          borderWidth: 1,
                          borderColor: colors.surface,
                        }}
                      />
                    )}
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Поиск"
                  onPress={() => {
                    closeMenu();
                    onSearch();
                  }}
                  style={({ pressed }) => [
                    styles.iconButton,
                    { opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <AppIcon name="search" size={21} color={colors.secondary} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Закрыть боковую панель"
                  onPress={closeMenu}
                  style={({ pressed }) => [
                    styles.iconButton,
                    { opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <AppIcon name="close" size={21} color={colors.secondary} />
                </Pressable>
              </View>
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.items}
              >
                {sideMenu
                  .map((name) =>
                    sideMenuItems.find((item) => item.name === name)!,
                  )
                  .map((item) => (
                    <Pressable
                      key={item.name}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: activeSection === item.name,
                      }}
                      onPress={() => {
                        closeMenu();
                        onNavigate(item.name);
                      }}
                      style={[
                        styles.item,
                        {
                          backgroundColor:
                            activeSection === item.name
                              ? colors.accentSurface
                              : "transparent",
                        },
                      ]}
                    >
                      <AppIcon
                        name={item.icon}
                        size={21}
                        color={
                          activeSection === item.name
                            ? colors.accentText
                            : colors.secondary
                        }
                      />
                      <Text
                        style={[
                          styles.itemText,
                          activeSection === item.name
                            ? { color: colors.accentText, fontWeight: "600" }
                            : { color: colors.text },
                        ]}
                      >
                        {item.title}
                      </Text>
                    </Pressable>
                  ))}
              </ScrollView>
              <View
                style={[
                  styles.items,
                  {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: activeSection === "Settings",
                  }}
                  onPress={() => {
                    closeMenu();
                    onNavigate("Settings");
                  }}
                  style={[
                    styles.item,
                    {
                      backgroundColor:
                        activeSection === "Settings"
                          ? colors.accentSurface
                          : "transparent",
                    },
                  ]}
                >
                  <AppIcon
                    name="settings"
                    size={21}
                    color={colors.accentText}
                  />
                  <Text style={[styles.itemText, { color: colors.text }]}>
                    Настройки
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    closeMenu();
                    onHelp();
                  }}
                  style={styles.item}
                >
                  <AppIcon name="help" size={21} color={colors.accentText} />
                  <Text style={[styles.itemText, { color: colors.text }]}>
                    Как пользоваться
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    closeMenu();
                    onAbout();
                  }}
                  style={styles.item}
                >
                  <AppIcon name="info" size={21} color={colors.accentText} />
                  <Text style={[styles.itemText, { color: colors.text }]}>
                    О приложении
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          </View>
        )}
      </View>
    </SideMenuContext.Provider>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  panel: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    paddingLeft: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1, fontSize: 21, letterSpacing: -0.6, fontWeight: "600" },
  iconButton: {
    width: 48,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  items: { padding: 12, gap: 3 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    gap: 12,
    padding: 12,
    borderRadius: 12,
  },
  itemText: { flex: 1, fontSize: 16 },
});
