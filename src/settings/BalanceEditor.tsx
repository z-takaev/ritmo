import { randomUUID } from "expo-crypto";
import { useState } from "react";
import { Text, View } from "react-native";
import { CoinField } from "../coins/CoinField";
import { useCoins } from "../coins/CoinsProvider";
import { ActionRow } from "../components/controls";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { control, spacing } from "../theme/tokens";

export function BalanceEditor({
  busy,
  run,
}: {
  busy: boolean;
  run: (operation: () => Promise<void>) => Promise<void>;
}) {
  const { colors } = useTheme();
  const caption = [ui.caption, { color: colors.secondary }];
  const coins = useCoins();
  const [balanceDraft, setBalanceDraft] = useState<string | null>(null);
  const [balanceAtEdit, setBalanceAtEdit] = useState<number | null>(null);
  const [editingBalance, setEditingBalance] = useState(false);
  return (
    <>
      <ActionRow
        icon="edit"
        label={
          editingBalance ? "Отменить изменение баланса" : "Изменить баланс"
        }
        expanded={editingBalance}
        disabled={busy || coins.loading || !!coins.error}
        onPress={() => {
          setEditingBalance(!editingBalance);
          setBalanceDraft(null);
          setBalanceAtEdit(null);
        }}
      />
      {editingBalance && (
        <View style={{ gap: spacing.sm, paddingBottom: spacing.md }}>
          <Text style={caption}>Новый баланс</Text>
          <View style={[ui.row, { alignItems: "center" }]}>
            <CoinField
              accessibilityLabel="Новый баланс монет"
              value={balanceDraft ?? String(coins.balance)}
              onChangeText={(value) => {
                if (balanceDraft === null) setBalanceAtEdit(coins.balance);
                setBalanceDraft(value);
              }}
              editable={!busy && !coins.loading && !coins.error}
            />
            <Button
              label="Сохранить"
              accessibilityLabel="Сохранить баланс"
              tone="primary"
              size="form"
              style={{ minHeight: control.touch }}
              disabled={
                busy || coins.loading || !!coins.error || balanceDraft === null
              }
              onPress={() => {
                const amount = /^\d+$/.test(balanceDraft?.trim() ?? "")
                  ? Number(balanceDraft?.trim())
                  : NaN;
                const expectedBalance = balanceAtEdit ?? coins.balance;
                const requestKey = randomUUID();
                void run(async () => {
                  try {
                    await coins.setBalance(amount, requestKey, expectedBalance);
                    setEditingBalance(false);
                  } finally {
                    setBalanceDraft(null);
                    setBalanceAtEdit(null);
                  }
                });
              }}
            />
          </View>
          <Text style={caption}>
            Укажите итоговую сумму. Разница сохранится в истории.
          </Text>
        </View>
      )}
      {coins.error && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {coins.error}
        </Text>
      )}
    </>
  );
}
