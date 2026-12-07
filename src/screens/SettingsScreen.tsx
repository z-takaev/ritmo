import { navigationItems, maxBottomTabs } from "../navigation/items";
import { randomUUID } from "expo-crypto";
import { useCoins } from "../coins/CoinsProvider";
import { ThemePicker } from "../settings/ThemePicker";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSQLiteContext } from "expo-sqlite";
import { useRef, useState } from "react";
import { Alert, Linking, Text, View } from "react-native";
import { exportBackup, selectBackup } from "../backup/native";
import { BackupRepository } from "../backup/repository";
import type { BackupPayload } from "../backup/model";
import {
  DisclosureRow,
  IconButton,
  Section,
  SwitchRow,
  TextField,
} from "../components/controls";
import { Button, Content, Screen, ui } from "../components/ui";
import { useResetDataSession } from "../database/DataSession";
import type { RootStackParams } from "../navigation/types";
import { useReminders } from "../reminders/RemindersProvider";
import { useSettings } from "../settings/SettingsProvider";
import { useTheme } from "../theme/ThemeProvider";
export function SettingsScreen({
  navigation,
}: {
  navigation: Pick<NativeStackNavigationProp<RootStackParams>, "navigate">;
}) {
  const database = useSQLiteContext();
  const reset = useResetDataSession();
  const { colors } = useTheme();
  const { theme, saveTheme, bottomTabs, saveBottomTabs } = useSettings();
  const coins = useCoins();
  const [balanceDraft, setBalanceDraft] = useState<string | null>(null);
  const [balanceAtEdit, setBalanceAtEdit] = useState<number | null>(null);
  const [tabsExpanded, setTabsExpanded] = useState(false);
  const [editingBalance, setEditingBalance] = useState(false);
  const reminders = useReminders();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [pending, setPending] = useState<BackupPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (operation: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Не удалось выполнить действие.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  const restore = () => {
    if (!pending || busy) return;
    const selected = pending;
    Alert.alert(
      "Заменить текущие данные?",
      "Задачи, привычки, цели, монеты и настройки будут заменены выбранной копией. Это действие нельзя отменить. Перед импортом сохраните текущую копию.",
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Заменить данные",
          style: "destructive",
          onPress: () =>
            void run(async () => {
              await new BackupRepository(database).restore(selected.data);
              reset();
            }),
        },
      ],
    );
  };
  const caption = [ui.caption, { color: colors.secondary }];
  return (
    <Screen bottom>
      <Content>
        <Section title="Тема">
          <ThemePicker
            value={theme}
            disabled={busy}
            onChange={(value) => void run(() => saveTheme(value))}
          />
        </Section>
        <Section title="Нижняя панель">
          <DisclosureRow
            label="Пункты навигации"
            value={`${bottomTabs.length} из ${maxBottomTabs}`}
            expanded={tabsExpanded}
            disabled={busy}
            onPress={() => setTabsExpanded(!tabsExpanded)}
          />
          <Text style={caption}>
            {navigationItems
              .filter((item) => bottomTabs.includes(item.name))
              .map((item) => item.title)
              .join(" · ") || "Нижняя панель скрыта"}
          </Text>
          {tabsExpanded &&
            navigationItems.map((item) => {
              const selected = bottomTabs.includes(item.name);
              return (
                <SwitchRow
                  key={item.name}
                  icon={item.icon}
                  label={item.title}
                  value={selected}
                  disabled={
                    busy || (!selected && bottomTabs.length >= maxBottomTabs)
                  }
                  onValueChange={(enabled) =>
                    void run(() =>
                      saveBottomTabs(
                        navigationItems
                          .filter((entry) =>
                            entry.name === item.name
                              ? enabled
                              : bottomTabs.includes(entry.name),
                          )
                          .map((entry) => entry.name),
                      ),
                    )
                  }
                />
              );
            })}
        </Section>
        <Section title="Напоминания">
          {reminders.error && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {reminders.error}
            </Text>
          )}
          <Button
            label="Разрешить уведомления"
            tone="primary"
            disabled={busy}
            onPress={() =>
              void run(async () => {
                await reminders.requestPermission();
                await reminders.retry();
              })
            }
          />
          <Button
            label="Настройки уведомлений"
            disabled={busy}
            onPress={() => void run(() => Linking.openSettings())}
          />
        </Section>
        <Section title="Монеты">
          <View style={[ui.row, { justifyContent: "space-between" }]}>
            <Text style={[ui.body, { color: colors.text }]}>
              Баланс:{" "}
              {coins.loading || coins.error
                ? "—"
                : coins.balance.toLocaleString("ru-RU")}
            </Text>
            <IconButton
              icon={editingBalance ? "close" : "edit"}
              label={
                editingBalance
                  ? "Отменить изменение баланса"
                  : "Изменить баланс"
              }
              disabled={busy || coins.loading || !!coins.error}
              onPress={() => {
                setEditingBalance(!editingBalance);
                setBalanceDraft(null);
                setBalanceAtEdit(null);
              }}
            />
          </View>
          {editingBalance && (
            <>
              <View style={[ui.row, { alignItems: "center" }]}>
                <TextField
                  accessibilityLabel="Новый баланс монет"
                  value={balanceDraft ?? String(coins.balance)}
                  onChangeText={(value) => {
                    if (balanceDraft === null) setBalanceAtEdit(coins.balance);
                    setBalanceDraft(value);
                  }}
                  keyboardType="number-pad"
                  editable={!busy && !coins.loading && !coins.error}
                  containerStyle={{ flex: 1, minWidth: 100 }}
                />
                <Button
                  label="Сохранить"
                  accessibilityLabel="Сохранить баланс"
                  tone="primary"
                  size="form"
                  disabled={
                    busy ||
                    coins.loading ||
                    !!coins.error ||
                    balanceDraft === null
                  }
                  onPress={() => {
                    const amount = /^\d+$/.test(balanceDraft?.trim() ?? "")
                      ? Number(balanceDraft?.trim())
                      : NaN;
                    const expectedBalance = balanceAtEdit ?? coins.balance;
                    const requestKey = randomUUID();
                    void run(async () => {
                      try {
                        await coins.setBalance(
                          amount,
                          requestKey,
                          expectedBalance,
                        );
                        setEditingBalance(false);
                      } finally {
                        setBalanceDraft(null);
                        setBalanceAtEdit(null);
                      }
                    });
                  }}
                />
              </View>
              <Text style={caption}>Изменение сохранится в истории монет.</Text>
            </>
          )}
          {coins.error && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {coins.error}
            </Text>
          )}
          <View style={ui.row}>
            <Button
              label="Тарифы сложности"
              disabled={busy}
              onPress={() => navigation.navigate("CoinSettings")}
            />
            <Button
              label="История монет"
              disabled={busy}
              onPress={() => navigation.navigate("CoinHistory")}
            />
          </View>
        </Section>
        <Section title="Резервная копия">
          <Text style={caption}>
            Сохраните копию или восстановите данные из файла.
          </Text>
          <View style={ui.row}>
            <Button
              label="Экспорт"
              tone="primary"
              disabled={busy}
              onPress={() => void run(() => exportBackup(database))}
            />
            <Button
              label="Импорт"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  setPending(null);
                  setPending(await selectBackup());
                })
              }
            />
          </View>
          {pending && (
            <View style={ui.stack}>
              <Text style={[ui.caption, { color: colors.text }]}>
                Копия проверена ·{" "}
                {new Date(pending.createdAt).toLocaleString("ru-RU")}
                {"\n"}Задач: {pending.data.tasks.length} · Привычек:{" "}
                {
                  pending.data.habits.filter((row) => row.deleted_at === null)
                    .length
                }{" "}
                · Целей:{" "}
                {
                  pending.data.goals.filter((row) => row.deleted_at === null)
                    .length
                }
                {"\n"}Операций монет: {pending.data.coin_operations.length}
              </Text>
              <Button
                label="Восстановить из копии"
                tone="danger"
                disabled={busy}
                onPress={restore}
              />
              <Button
                label="Отменить выбор"
                tone="plain"
                disabled={busy}
                onPress={() => setPending(null)}
              />
            </View>
          )}
        </Section>
        <Section title="Сброс данных">
          <View style={[ui.row, { justifyContent: "space-between" }]}>
            <Text style={[ui.caption, { color: colors.secondary, flex: 1 }]}>
              Удалить все данные
            </Text>
            <IconButton
              icon="trash"
              label="Удалить все данные"
              tone="danger"
              disabled={busy}
              onPress={() =>
                Alert.alert(
                  "Удалить все данные?",
                  "Задачи, привычки, цели и история монет будут удалены. Настройки вернутся к начальным. Восстановить данные можно только из ранее сохранённой копии.",
                  [
                    { text: "Отмена", style: "cancel" },
                    {
                      text: "Удалить всё",
                      style: "destructive",
                      onPress: () =>
                        void run(async () => {
                          await new BackupRepository(database).clear();
                          reset();
                        }),
                    },
                  ],
                )
              }
            />
          </View>
        </Section>
        {busy && (
          <Text accessibilityLiveRegion="polite" style={caption}>
            Выполняем…
          </Text>
        )}
        {error && (
          <Text
            accessibilityRole="alert"
            style={[ui.body, { color: colors.danger }]}
          >
            {error}
          </Text>
        )}
      </Content>
    </Screen>
  );
}
