import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HeaderProgress } from "../components/HeaderProgress";
import { AppIcon } from "../components/AppIcon";
import { BalancePanel } from "../coins/BalancePanel";
import { useTheme } from "../theme/ThemeProvider";
import { useSideMenu } from "./SideMenu";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParams } from "./types";
import { TourTarget } from "../onboarding/TourTarget";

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
          <AppIcon name="menu" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.balance}>
          <HeaderProgress section={section} />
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
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    paddingRight: 16,
    gap: 12,
  },
  balance: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginLeft: "auto",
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
