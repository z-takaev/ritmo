import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { useTheme } from "../theme/ThemeProvider";
import { useAnimatedBalance } from "./useAnimatedBalance";
import { useCoins } from "./CoinsProvider";

export function BalancePanel({ onHistory }: { onHistory: () => void }) {
  const { colors } = useTheme();
  const { balance, loading, error } = useCoins();
  const displayedBalance = useAnimatedBalance(balance, !loading && !error);
  return (
    <View style={styles.panel}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          loading || error
            ? "История монет"
            : `Баланс ${balance} монет. Открыть историю`
        }
        onPress={onHistory}
        style={styles.balance}
      >
        <View style={[styles.surface, { backgroundColor: colors.surface }]}>
          <View style={styles.coinIcon}>
            <AppIcon name="coins" color={colors.coin} size={18} />
          </View>
          <View style={styles.amount}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.value, { color: colors.text }]}
            >
              {loading || error
                ? "—"
                : displayedBalance.toLocaleString("ru-RU")}
            </Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    flexDirection: "row",
    alignSelf: "center",
    maxWidth: "100%",
    flexShrink: 1,
    alignItems: "center",
  },
  balance: {
    flexShrink: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  surface: {
    minHeight: 35,
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  coinIcon: {
    flexShrink: 0,
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  amount: {
    minWidth: 0,
    flexDirection: "row",
    flexShrink: 1,
    alignItems: "center",
    gap: 5,
  },
  value: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
