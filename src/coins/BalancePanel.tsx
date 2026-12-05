import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { useTheme } from "../theme/ThemeProvider";
import { useCoins } from "./CoinsProvider";

export function BalancePanel({ onHistory }: { onHistory: () => void }) {
  const { colors } = useTheme();
  const { balance, loading, error } = useCoins();
  return (
    <View
      style={[
        styles.panel,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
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
            {loading || error ? "—" : balance.toLocaleString("ru-RU")}
          </Text>
          <Text style={[styles.label, { color: colors.secondary }]}>монет</Text>
        </View>
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 12,
    alignSelf: "flex-start",
    maxWidth: "100%",
    alignItems: "center",
  },
  balance: {
    flexShrink: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 0,
  },
  coinIcon: {
    flexShrink: 0,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  amount: {
    minWidth: 0,
    flexDirection: "row",
    flexShrink: 1,
    alignItems: "center",
    gap: 8,
  },
  value: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 24,
    includeFontPadding: false,
    fontWeight: "600",
  },
  label: {
    flexShrink: 0,
    fontSize: 13,
    lineHeight: 24,
    includeFontPadding: false,
  },
});
