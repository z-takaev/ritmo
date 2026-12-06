import { navigationItems, maxBottomTabs } from "../navigation/items";
import { AppIcon } from "../components/AppIcon";
import { randomUUID } from "expo-crypto";
import { useCoins } from "../coins/CoinsProvider";
import { ThemePicker } from "../settings/ThemePicker";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSQLiteContext } from "expo-sqlite";
import { useRef, useState } from "react";
import { Alert, Linking, Switch, Text, TextInput, View } from "react-native";
import { exportBackup, selectBackup } from "../backup/native";
import { BackupRepository } from "../backup/repository";
import type { BackupPayload } from "../backup/model";
import { Button, Content, Screen, ui } from "../components/ui";
import { useResetDataSession } from "../database/DataSession";
import type { RootStackParams } from "../navigation/types";
import { useReminders } from "../reminders/RemindersProvider";
import { useSettings } from "../settings/SettingsProvider";
import { useTheme } from "../theme/ThemeProvider";
export function SettingsScreen({
  navigation,
}: { navigation: Pick<NativeStackNavigationProp<RootStackParams>, "navigate"> }) {
  const database = useSQLiteContext();
  const reset = useResetDataSession();
  const { colors } = useTheme();
  const { theme, saveTheme, bottomTabs, saveBottomTabs } = useSettings();
  const coins = useCoins();
  const [balanceDraft, setBalanceDraft] = useState<string | null>(null);
  const [balanceAtEdit, setBalanceAtEdit] = useState<number | null>(null);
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
  const panel = [
    ui.panel,
    { backgroundColor: colors.surface, borderColor: colors.border },
  ];
  const caption = [ui.caption, { color: colors.secondary }];
  return (
    <Screen bottom>
      <Content>
        <View style={panel}>
          <Text
            accessibilityRole="header"
            style={[ui.sectionTitle, { color: colors.text }]}
          >
            Тема
          </Text>
          <ThemePicker
            value={theme}
            disabled={busy}
            onChange={(value) => void run(() => saveTheme(value))}
          />
        </View>
        <View style={panel}>
          <Text accessibilityRole="header" style={[ui.sectionTitle, { color: colors.text }]}>
            Нижняя панель
          </Text>
          <Text style={caption}>Выберите до 4 пунктов · {bottomTabs.length} из {maxBottomTabs}</Text>
          {navigationItems.map((item) => {
            const selected = bottomTabs.includes(item.name);
            return (
              <View key={item.name} style={[ui.row, { alignItems: "center", flexWrap: "nowrap", minHeight: 48 }]}>
                <AppIcon name={item.icon} size={23} color={colors.accentText} />
                <Text style={[ui.body, { color: colors.text, flex: 1 }]}>{item.title}</Text>
                <Switch
                  accessibilityLabel={`${item.title} в нижней панели`}
                  value={selected}
                  disabled={busy || (!selected && bottomTabs.length >= maxBottomTabs)}
                  trackColor={{ false: colors.border, true: colors.accent }}
                  onValueChange={(enabled) => void run(() => saveBottomTabs(
                    navigationItems.filter((entry) => entry.name === item.name ? enabled : bottomTabs.includes(entry.name))
                      .map((entry) => entry.name),
                  ))}
                />
              </View>
            );
          })}
        </View>
        <View style={panel}>
          <Text
            accessibilityRole="header"
            style={[ui.sectionTitle, { color: colors.text }]}
          >
            Напоминания
          </Text>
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
            style={{ paddingVertical: 10, paddingHorizontal: 16 }}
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
            style={{ paddingVertical: 10, paddingHorizontal: 16 }}
            disabled={busy}
            onPress={() => void run(() => Linking.openSettings())}
          />
        </View>
        <View style={panel}>
          <Text
            accessibilityRole="header"
            style={[ui.sectionTitle, { color: colors.text }]}
          >
            Монеты
          </Text>
          <Text style={caption}>
            Текущий баланс:{" "}
            {coins.loading || coins.error
              ? "—"
              : coins.balance.toLocaleString("ru-RU")}
          </Text>
          <View style={[ui.row, { alignItems: "center" }]}>
            <TextInput
              accessibilityLabel="Новый баланс монет"
              value={balanceDraft ?? String(coins.balance)}
              onChangeText={(value) => {
                if (balanceDraft === null) setBalanceAtEdit(coins.balance);
                setBalanceDraft(value);
              }}
              keyboardType="number-pad"
              editable={!busy && !coins.loading && !coins.error}
              style={[
                ui.input,
                {
                  width: 128,
                  maxWidth: "100%",
                  paddingHorizontal: 12,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
            />
            <Button
              label="Сохранить"
              accessibilityLabel="Сохранить баланс"
              tone="primary"
              style={{ minHeight: 48 }}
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
                  } finally {
                    setBalanceDraft(null);
                    setBalanceAtEdit(null);
                  }
                });
              }}
            />
          </View>
          {coins.error && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {coins.error}
            </Text>
          )}
          <Text style={caption}>Изменение сохранится в истории монет.</Text>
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
        </View>
        <View style={panel}>
          <Text
            accessibilityRole="header"
            style={[ui.sectionTitle, { color: colors.text }]}
          >
            Резервная копия
          </Text>
          <Text style={caption}>
            Сохраните копию или восстановите данные из файла.
          </Text>
          <View style={ui.row}>
            <Button
              label="Экспорт"
              tone="primary"
              style={{ paddingVertical: 10, paddingHorizontal: 20 }}
              disabled={busy}
              onPress={() => void run(() => exportBackup(database))}
            />
            <Button
              label="Импорт"
              style={{ paddingVertical: 10, paddingHorizontal: 20 }}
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
        </View>
        <View style={panel}>
          <Text
            accessibilityRole="header"
            style={[ui.sectionTitle, { color: colors.text }]}
          >
            Сброс данных
          </Text>
          <Button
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
