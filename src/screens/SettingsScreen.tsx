import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  type ComponentRef,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { type ScrollView, Text, View } from "react-native";
import { SoundSettings } from "../audio/SoundSettings";
import {
  ActionRow,
  DisclosureRow,
  RowDivider,
  Section,
  SwitchRow,
} from "../components/controls";
import { Content, Screen, ui } from "../components/ui";
import {
  configurableSideMenuItems,
  maxBottomTabs,
  navigationItems,
} from "../navigation/items";
import type { RootStackParams } from "../navigation/types";
import { NewYearContext } from "../newYear/NewYear";
import { useReminders } from "../reminders/RemindersProvider";
import { BalanceEditor } from "../settings/BalanceEditor";
import { DataSettings } from "../settings/DataSettings";
import { NavigationEditor } from "../settings/NavigationEditor";
import { useSettings } from "../settings/SettingsProvider";
import { ThemePicker } from "../settings/ThemePicker";
import { useTheme } from "../theme/ThemeProvider";
import { spacing } from "../theme/tokens";

type SettingsGroup = "theme" | "navigation" | "reminders" | "coins" | "data";

export function SettingsScreen({
  navigation,
  previewCoins,
}: {
  previewCoins?: "top" | "scroll" | "focus";
  navigation: Pick<NativeStackNavigationProp<RootStackParams>, "navigate">;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [coinsY, setCoinsY] = useState(0);
  useEffect(() => {
    if (!previewCoins || !coinsY) return;
    scroll.current?.scrollTo({
      y: previewCoins === "top" ? 0 : Math.max(0, coinsY - spacing.xl),
      animated: previewCoins === "scroll",
    });
  }, [coinsY, previewCoins]);

  const { colors } = useTheme();
  const newYear = useContext(NewYearContext);
  const {
    theme,
    saveTheme,
    bottomTabs,
    saveBottomTabs,
    sideMenu,
    saveSideMenu,
  } = useSettings();
  const reminders = useReminders();
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<SettingsGroup | null>(null);
  const locked = useRef(false);
  const [error, setError] = useState<{
    group: SettingsGroup;
    message: string;
  } | null>(null);
  const disabled = busy !== null || dragging;
  const run = async (group: SettingsGroup, operation: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(group);
    setError(null);
    try {
      await operation();
    } catch (error) {
      setError({
        group,
        message:
          error instanceof Error
            ? error.message
            : "Не удалось выполнить действие.",
      });
    } finally {
      locked.current = false;
      setBusy(null);
    }
  };
  const showError = (group: SettingsGroup) => {
    const message =
      error?.group === group
        ? error.message
        : group === "reminders"
          ? reminders.error
          : null;
    return (
      message && (
        <Text
          accessibilityRole="alert"
          style={[
            ui.caption,
            { color: colors.danger, paddingVertical: spacing.sm },
          ]}
        >
          {message}
        </Text>
      )
    );
  };

  return (
    <Screen bottom>
      <Content
        scrollRef={scroll}
        contentStyle={{ paddingTop: spacing.xs, gap: spacing.md }}
        scrollEnabled={!dragging}
      >
        <Section grouped title="Оформление">
          <View
            style={{
              paddingTop: spacing.sm,
              paddingBottom: newYear ? 0 : spacing.sm,
            }}
          >
            <ThemePicker
              value={theme}
              disabled={disabled}
              onChange={(value) => void run("theme", () => saveTheme(value))}
            />
          </View>
          {newYear && (
            <SwitchRow
              label="Новогоднее оформление"
              value={newYear.enabled}
              disabled={disabled}
              onValueChange={(value) =>
                void run("theme", () => newYear.save(value))
              }
            />
          )}
          {showError("theme")}
        </Section>

        <Section grouped title="Интерфейс">
          <DisclosureRow
            icon="tabs"
            label="Нижняя панель"
            value={
              bottomTabs.length
                ? `${bottomTabs.length} из ${maxBottomTabs}`
                : "Скрыта"
            }
            accessibilityHint="Изменить видимость и порядок вкладок"
            disabled={disabled}
          >
            <NavigationEditor
              items={navigationItems}
              value={bottomTabs}
              limit={maxBottomTabs}
              disabled={busy !== null}
              onDragging={setDragging}
              onChange={(value) =>
                run("navigation", () => saveBottomTabs(value))
              }
            />
          </DisclosureRow>
          <RowDivider />
          <DisclosureRow
            icon="menu"
            label="Боковое меню"
            value={`${sideMenu.length} из ${configurableSideMenuItems.length}`}
            accessibilityHint="Изменить видимость и порядок разделов"
            disabled={disabled}
          >
            <NavigationEditor
              items={configurableSideMenuItems}
              groupHidden
              value={sideMenu}
              disabled={busy !== null}
              onDragging={setDragging}
              onChange={(value) => run("navigation", () => saveSideMenu(value))}
            />
          </DisclosureRow>
          {showError("navigation")}
        </Section>

        <Section grouped title="Звуки и уведомления">
          <SoundSettings disabled={disabled} />
          <RowDivider />
          <ActionRow
            icon="bell"
            label="Напоминания"
            value={
              reminders.permissionGranted === null
                ? "Проверка…"
                : reminders.permissionGranted
                  ? "Включены"
                  : "Выключены"
            }
            accessibilityHint="Управление разрешением на уведомления о задачах"
            disabled={disabled}
            onPress={() => void run("reminders", reminders.managePermission)}
          />
          {showError("reminders")}
        </Section>

        <Section
          grouped
          title="Монеты"
          onLayout={
            previewCoins
              ? (event) => setCoinsY(event.nativeEvent.layout.y)
              : undefined
          }
        >
          <BalanceEditor
            busy={disabled}
            run={(operation) => run("coins", operation)}
          />
          {showError("coins")}
          <RowDivider />
          <ActionRow
            icon="coins"
            label="Награды за выполнение"
            touchHint="coinSettings"
            accessibilityHint="Изменить количество монет за задачи и привычки"
            disabled={disabled}
            onPress={() => navigation.navigate("CoinSettings")}
          />
          <RowDivider />
          <ActionRow
            icon="clock"
            label="История операций"
            disabled={disabled}
            onPress={() => navigation.navigate("CoinHistory")}
          />
        </Section>

        <DataSettings
          busy={disabled}
          run={(operation) => run("data", operation)}
          error={error?.group === "data" ? error.message : null}
        />
        {busy === "data" && (
          <Text
            accessibilityLiveRegion="polite"
            style={[ui.caption, { color: colors.secondary }]}
          >
            Выполняем…
          </Text>
        )}
      </Content>
    </Screen>
  );
}
