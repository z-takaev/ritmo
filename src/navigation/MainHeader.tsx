import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTaskDate } from "./TaskDateProvider";
import { useToday } from "../tasks/useToday";
import { formatDate } from "../tasks/dates";
import { AppIcon } from "../components/AppIcon";
import { BalancePanel } from "../coins/BalancePanel";
import { useTheme } from "../theme/ThemeProvider";
import { useSideMenu } from "./SideMenu";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParams } from "./types";
import { TourTarget } from "../onboarding/TourTarget";
import { navigationItems } from "./items";

function SectionTitle({ section }: { section: string }) {
  const { selectedDate } = useTaskDate();
  const today = useToday();
  const item = navigationItems.find((entry) => entry.name === section);
  const title = item && "tabTitle" in item ? item.tabTitle : item?.title;
  const { colors } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[styles.title, { color: colors.text }]}
    >
      {section === "Tasks" && selectedDate !== today
        ? formatDate(selectedDate, { day: "numeric", month: "short" })
        : title}
    </Text>
  );
}
export function MainHeader({ section }: { section: string }) {
  const { colors } = useTheme();
  const openMenu = useSideMenu();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ backgroundColor: colors.background }}
    >
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Открыть меню"
          onPress={() => openMenu(section)}
          style={styles.menu}
        >
          <AppIcon name="menu" size={23} color={colors.text} />
        </Pressable>
        <SectionTitle section={section} />
        <View style={styles.balance}>
          {section === "Tasks" ? (
            <TourTarget id="balance" style={{ flexShrink: 1 }}>
              <BalancePanel
                onHistory={() => navigation.navigate("CoinHistory")}
              />
            </TourTarget>
          ) : (
            <BalancePanel
              onHistory={() => navigation.navigate("CoinHistory")}
            />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  title: {
    fontSize: 22,
    letterSpacing: -0.55,
    fontWeight: "600",
    flexShrink: 1,
  },
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 4,
    paddingRight: 16,
    gap: 0,
  },
  balance: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginLeft: "auto",
    paddingLeft: 8,
    flexShrink: 1,
    minWidth: 0,
  },
  menu: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
