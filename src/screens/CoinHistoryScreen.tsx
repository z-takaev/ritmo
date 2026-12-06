import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { useCoins } from "../coins/CoinsProvider";
import { Button, EmptyState, LoadState, Screen, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { formatDate } from "../tasks/dates";
import { useTheme } from "../theme/ThemeProvider";

const labels = {
  adjustment: "Изменение баланса",
  earn: "Начисление",
  reversal: "Отмена выполнения",
  spend: "Покупка",
  refund: "Отмена покупки",
};
export function CoinHistoryScreen({
  navigation,
}: NativeStackScreenProps<RootStackParams, "CoinHistory">) {
  const { balance, history, loading, error, reload } = useCoins();
  const { colors } = useTheme();
  return (
    <Screen bottom>
      <FlatList
        data={loading || error ? [] : history}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[ui.content, { gap: 0 }]}
        ListHeaderComponent={
          <View style={{ gap: 16, marginBottom: 16 }}>
            <Text style={[ui.title, { color: colors.text }]}>
              {loading || error ? "—" : balance.toLocaleString("ru-RU")} монет
            </Text>
            <Button
              label="Настройки тарифов"
              onPress={() => navigation.navigate("CoinSettings")}
            />
            <LoadState
              loading={loading}
              error={error}
              retry={() => void reload()}
            />
          </View>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <EmptyState
              title="История пока пуста"
              description="Монеты начисляются за новые выполнения задач и привычек. Старые отметки не учитываются."
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { borderColor: colors.border }]}>
            <View style={styles.details}>
              <Text numberOfLines={2} style={[ui.body, { color: colors.text }]}>
                {item.label}
              </Text>
              <Text style={[ui.caption, { color: colors.secondary }]}>
                {labels[item.kind]}
                {item.sourceDate ? ` · за ${formatDate(item.sourceDate)}` : ""}
              </Text>
              <Text style={[ui.caption, { color: colors.secondary }]}>
                {new Date(item.createdAt).toLocaleString("ru-RU", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
            <Text
              style={[
                styles.amount,
                { color: item.amount < 0 ? colors.danger : colors.accentText },
              ]}
            >
              {item.amount > 0 ? "+" : ""}
              {item.amount.toLocaleString("ru-RU")}
            </Text>
          </View>
        )}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  details: { flex: 1, minWidth: 0, gap: 4 },
  amount: { fontSize: 18, fontWeight: "600" },
});
