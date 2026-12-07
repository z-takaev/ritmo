import { BlurTargetView } from "expo-blur";
import {
  createContext,
  type PropsWithChildren,
  type ComponentRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  BackHandler,
  Easing,
  Pressable,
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
  onAbout,
}: PropsWithChildren<{
  onNavigate: (screen: MainRouteName) => void;
  onAbout: () => void;
}>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(320, width - 48);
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
                  accessibilityLabel="Уведомления, скоро"
                  accessibilityState={{ disabled: true }}
                  disabled
                  style={styles.iconButton}
                >
                  <AppIcon name="bell" size={22} color={colors.secondary} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Поиск, скоро"
                  accessibilityState={{ disabled: true }}
                  disabled
                  style={styles.iconButton}
                >
                  <AppIcon name="search" size={22} color={colors.secondary} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Закрыть боковую панель"
                  onPress={closeMenu}
                  style={styles.iconButton}
                >
                  <AppIcon name="close" size={22} color={colors.text} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={styles.items}>
                {sideMenuItems.map((item) => (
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
                    style={({ pressed }) => [
                      styles.item,
                      {
                        backgroundColor:
                          pressed || activeSection === item.name
                            ? colors.accentSurface
                            : "transparent",
                      },
                    ]}
                  >
                    <AppIcon
                      name={item.icon}
                      size={23}
                      color={colors.accentText}
                    />
                    <Text style={[styles.itemText, { color: colors.text }]}>
                      {item.title}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    closeMenu();
                    onAbout();
                  }}
                  style={({ pressed }) => [
                    styles.item,
                    {
                      backgroundColor: pressed
                        ? colors.accentSurface
                        : "transparent",
                    },
                  ]}
                >
                  <AppIcon name="info" size={23} color={colors.accentText} />
                  <Text style={[styles.itemText, { color: colors.text }]}>
                    О приложении
                  </Text>
                </Pressable>
              </ScrollView>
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
  title: { flex: 1, fontSize: 20, fontWeight: "700" },
  iconButton: {
    width: 48,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  items: { padding: 12 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    gap: 12,
    padding: 12,
    borderRadius: 12,
  },
  itemText: { flex: 1, fontSize: 16 },
});
