import {
  useWindowDimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppIcon } from "../components/AppIcon";
import { BadgeFrost } from "../newYear/Decorations";
import { useNewYear } from "../newYear/NewYear";
import { levelProgress } from "../statistics/experience";
import { useTheme } from "../theme/ThemeProvider";
import { useAnimatedBalance } from "./useAnimatedBalance";
import { useCoins } from "./CoinsProvider";

function HeaderBadge({
  icon,
  value,
}: {
  icon: "level" | "coins";
  value: string;
}) {
  const { width } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const festive = useNewYear();
  const frost = isDark ? "#20354E" : "#EFF8FF";
  return (
    <View
      style={[
        styles.surface,
        width < 350 && { paddingHorizontal: 6, gap: 3 },
        { backgroundColor: festive ? frost : colors.surface },
      ]}
    >
      {festive && <BadgeFrost variant={icon} />}
      <AppIcon
        name={icon}
        color={icon === "level" ? colors.accentText : colors.coin}
        size={18}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        style={[styles.value, { color: colors.text }]}
      >
        {value}
      </Text>
    </View>
  );
}

export function BalancePanel({
  onHistory,
  onLevel,
}: {
  onHistory: () => void;
  onLevel: () => void;
}) {
  const { balance, totalExperience, loading, error } = useCoins();
  const displayedBalance = useAnimatedBalance(balance, !loading && !error);
  const level =
    loading || error || totalExperience === null
      ? null
      : levelProgress(totalExperience).level;
  return (
    <View style={styles.panel}>
      <Pressable
        style={styles.balance}
        accessibilityRole="button"
        accessibilityLabel={`Уровень ${level ?? "недоступен"}. Открыть профиль`}
        onPress={onLevel}
      >
        <HeaderBadge icon="level" value={`Ур. ${level ?? "—"}`} />
      </Pressable>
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
        <HeaderBadge
          icon="coins"
          value={
            loading || error ? "—" : displayedBalance.toLocaleString("ru-RU")
          }
        />
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    flexDirection: "row",
    alignSelf: "center",
    gap: 6,
    maxWidth: "100%",
    flexShrink: 1,
    alignItems: "center",
  },
  balance: {
    flexShrink: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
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
  value: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
