import { CoinField } from "../coins/CoinField";
import { SoundSettings } from "../audio/SoundSettings";
import { AppIcon } from "../components/AppIcon";
import { NavigationEditor } from "../settings/NavigationEditor";
import {
  configurableSideMenuItems,
  navigationItems,
  maxBottomTabs,
} from "../navigation/items";
import { randomUUID } from "expo-crypto";
import { useCoins } from "../coins/CoinsProvider";
import { ThemePicker } from "../settings/ThemePicker";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSQLiteContext } from "expo-sqlite";
import { useRef, useState } from "react";
import { Alert, Linking, StyleSheet, Text, View } from "react-native";
import { exportBackup, selectBackup } from "../backup/native";
import { BackupRepository } from "../backup/repository";
import type { BackupPayload } from "../backup/model";
import {
  ActionRow,
  DisclosureRow,
  IconButton,
  Section,
  SwitchRow,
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
  const {
    theme,
    saveTheme,
    bottomTabs,
    saveBottomTabs,
    sideMenu,
    saveSideMenu,
  } = useSettings();
  const coins = useCoins();
  const [balanceDraft, setBalanceDraft] = useState<string | null>(null);
  const [balanceAtEdit, setBalanceAtEdit] = useState<number | null>(null);
  const [menuExpanded, setMenuExpanded] = useState(false);
  const [dragging, setDragging] = useState(false);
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
      <Content
        contentStyle={{ gap: 12, paddingTop: 8 }}
        scrollEnabled={!dragging}
      >
        <Section title="Тема">
          <ThemePicker
            value={theme}
            disabled={busy}
            onChange={(value) => void run(() => saveTheme(value))}
          />
        </Section>
        <Section title="Навигация">
          <DisclosureRow
            label="Нижняя панель"
            value={`${bottomTabs.length} из ${maxBottomTabs}`}
            expanded={tabsExpanded}
            disabled={busy || dragging}
            onPress={() => setTabsExpanded(!tabsExpanded)}
          />
          <Text style={caption}>
            {bottomTabs
              .map(
                (name) =>
                  navigationItems.find((item) => item.name === name)!.title,
              )
              .join(" · ") || "Нижняя панель скрыта"}
          </Text>
          {tabsExpanded && (
            <NavigationEditor
              items={navigationItems}
              value={bottomTabs}
              limit={maxBottomTabs}
              disabled={busy}
              onDragging={setDragging}
              onChange={(value) => run(() => saveBottomTabs(value))}
            />
          )}
          <View
            style={{
              height: StyleSheet.hairlineWidth,
              backgroundColor: colors.border,
            }}
          />
          <DisclosureRow
            label="Боковое меню"
            expanded={menuExpanded}
            disabled={busy || dragging}
            onPress={() => setMenuExpanded(!menuExpanded)}
          />
          <Text style={caption}>
            {[
              ...sideMenu.map(
                (name) =>
                  navigationItems.find((item) => item.name === name)!.title,
              ),
              "Настройки",
              "О приложении",
            ].join(" · ")}
          </Text>
          {menuExpanded && (
            <>
              <NavigationEditor
                items={configurableSideMenuItems}
                value={sideMenu}
                disabled={busy}
                onDragging={setDragging}
                onChange={(value) => run(() => saveSideMenu(value))}
              />
              <SwitchRow
                label="Настройки"
                icon="settings"
                value
                disabled
                onValueChange={() => {}}
              />
              <SwitchRow
                label="О приложении"
                icon="info"
                value
                disabled
                onValueChange={() => {}}
              />
            </>
          )}
        </Section>
        <SoundSettings disabled={busy || dragging} />
        <Section title="Напоминания">
          {reminders.error && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {reminders.error}
            </Text>
          )}
          <View style={[ui.row, { flexWrap: "nowrap", alignItems: "center" }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[ui.body, { color: colors.text }]}>
                {reminders.permissionGranted === true
                  ? "Уведомления разрешены"
                  : reminders.permissionGranted === false
                    ? "Уведомления отключены"
                    : "Уведомления о задачах"}
              </Text>
              <Text style={caption}>
                {reminders.permissionGranted === false
                  ? "Разрешите их для напоминаний о задачах."
                  : "Время выбирается в самой задаче."}
              </Text>
            </View>
            {reminders.permissionGranted === true ? (
              <AppIcon name="check" size={22} color={colors.accentText} />
            ) : (
              <Button
                label="Разрешить"
                accessibilityLabel="Разрешить уведомления о задачах"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    await reminders.requestPermission();
                    await reminders.retry();
                  })
                }
              />
            )}
          </View>
          <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
            <ActionRow
              icon="bell"
              label="Звук и уведомления"
              description="Настройки приложения в телефоне"
              disabled={busy}
              onPress={() => void run(() => Linking.openSettings())}
            />
          </View>
        </Section>
        <Section title="Монеты">
          <View
            style={[
              ui.row,
              { justifyContent: "space-between", alignItems: "center" },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={caption}>Текущий баланс</Text>
              <View
                style={[ui.row, { flexWrap: "nowrap", alignItems: "center" }]}
              >
                <AppIcon name="coins" size={24} color={colors.coin} />
                <Text
                  style={{
                    color: colors.text,
                    fontSize: 26,
                    lineHeight: 34,
                    fontWeight: "600",
                    flexShrink: 1,
                  }}
                >
                  {coins.loading || coins.error
                    ? "—"
                    : coins.balance.toLocaleString("ru-RU")}
                </Text>
              </View>
            </View>
            <Button
              label={editingBalance ? "Отмена" : "Изменить"}
              accessibilityLabel={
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
              <Text style={caption}>
                Укажите итоговую сумму. Разница сохранится в истории.
              </Text>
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
          <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
            <ActionRow
              icon="coins"
              label="Награды за выполнение"
              description={
                coins.loading || coins.error
                  ? "Монеты за задачи и привычки"
                  : `Низкая ${coins.rates.low} · Средняя ${coins.rates.medium} · Высокая ${coins.rates.high}`
              }
              disabled={busy}
              onPress={() => navigation.navigate("CoinSettings")}
            />
          </View>
          <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
            <ActionRow
              icon="tasks"
              label="История операций"
              description="Начисления, покупки и изменения баланса"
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
