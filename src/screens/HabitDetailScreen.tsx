import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSQLiteContext } from "expo-sqlite";
import {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, type ScrollView, StyleSheet, Text, View } from "react-native";

import { useCoins } from "../coins/CoinsProvider";
import { AppIcon } from "../components/AppIcon";
import { EmptyList } from "../components/EmptyList";
import { Metric } from "../components/Metric";
import { WeekCalendar } from "../components/WeekCalendar";
import { IconButton, Section } from "../components/controls";
import { Content, Screen, ui } from "../components/ui";
import { ActivityGrid, dayLabels } from "../habits/ActivityGrid";
import { HabitCompletionControl } from "../habits/HabitRow";
import { useHabits } from "../habits/HabitsProvider";
import { habitDetails, nextScheduledDate } from "../habits/details";
import {
  isScheduled,
  activeOrPendingPause,
  pauseAt,
  scheduleFor,
  weekdays,
  type Habit,
} from "../habits/model";
import { readHabitEarnings, type HabitEarnings } from "../habits/repository";
import { TouchHint } from "../help/TouchHint";
import { useReducedNavigationMotion } from "../navigation/motion";
import type { RootStackParams } from "../navigation/types";
import { DifficultyBadge } from "../tasks/DifficultyBadge";
import { formatDate } from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function HabitDetailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParams, "HabitDetail">) {
  const { habits, busy, loading, error } = useHabits();
  const habit = habits.find((item) => item.id === route.params.habitId);
  const focused = useIsFocused();
  const db = useSQLiteContext();
  const [result, setResult] = useState<{
    habit: Habit;
    earnings: HabitEarnings | null;
  }>();
  useEffect(() => {
    if (!habit) return;
    let active = true;
    void readHabitEarnings(db, habit.id).then(
      (earnings) => {
        if (active) setResult({ habit, earnings });
      },
      () => {
        if (active) setResult({ habit, earnings: null });
      },
    );
    return () => {
      active = false;
    };
  }, [db, habit]);
  useEffect(() => {
    if (focused && !loading && !busy && !error && !habit) navigation.goBack();
  }, [focused, loading, busy, error, habit, navigation]);
  return (
    <HabitDetails
      route={route}
      navigation={navigation}
      earnings={result && result.habit === habit ? result.earnings : undefined}
    />
  );
}

export function HabitDetails({
  route,
  navigation,
  previewDate,
  earnings,
}: {
  route: { params: { habitId: number } };
  navigation: {
    goBack: () => void;
    navigate: (name: "HabitForm", params: { habitId: number }) => void;
  };
  previewDate?: string;
  earnings?: HabitEarnings | null;
}) {
  const { colors } = useTheme();
  const { habits, busy, pause: setPaused } = useHabits();
  const { rates, loading, error } = useCoins();
  const habit = habits.find((item) => item.id === route.params.habitId);
  const today = useToday();
  const [selectedDate, setDate] = useState<string>();
  const date = previewDate ?? selectedDate ?? today;
  const scroll = useRef<ComponentRef<ScrollView>>(null);
  const calendarY = useRef(0);
  const reducedMotion = useReducedNavigationMotion();
  const selectFromGrid = useCallback(
    (day: string) => {
      setDate(day === today ? undefined : day);
      scroll.current?.scrollTo({
        y: Math.max(0, calendarY.current - 12),
        animated: !reducedMotion,
      });
    },
    [today, reducedMotion],
  );
  const stats = useMemo(
    () => (habit ? habitDetails(habit, today) : null),
    [habit, today],
  );
  if (!habit || !stats)
    return (
      <Screen bottom>
        <Content>
          <EmptyList
            icon="habits"
            title="Привычка не найдена"
            description="Вернись к списку привычек."
          />
        </Content>
      </Screen>
    );
  const days = scheduleFor(habit, stats.start > today ? stats.start : today);
  const schedule =
    days.length === 7
      ? "Каждый день"
      : weekdays
          .filter((day) => days.includes(day.value))
          .map((day) => day.label)
          .join(" · ");
  const reward =
    habit.rewardOverride ?? (loading || error ? null : rates[habit.difficulty]);
  const pause = activeOrPendingPause(habit, today);
  const planned = isScheduled(habit, date);
  const dateTitle = (date === today ? "Сегодня, " : "") + dayTitle(date, today);
  const status = selectedDayStatus(habit, date, today, planned);

  return (
    <Screen bottom>
      <Content scrollRef={scroll} contentStyle={styles.content}>
        <View style={styles.heading}>
          <View style={styles.row}>
            <Text
              accessibilityRole="header"
              style={[ui.title, { color: colors.text, flex: 1 }]}
            >
              {habit.title}
            </Text>
            <View style={ui.iconActions}>
              <IconButton
                icon={pause ? "play" : "pause"}
                tone="tinted"
                label={
                  pause
                    ? pause.start > today
                      ? "Отменить паузу"
                      : "Возобновить привычку"
                    : "Приостановить привычку"
                }
                disabled={busy}
                onPress={() =>
                  void setPaused(habit.id, !pause).catch(() =>
                    Alert.alert(
                      "Не удалось изменить паузу",
                      "Попробуйте ещё раз.",
                    ),
                  )
                }
              />
              <IconButton
                icon="edit"
                tone="tinted"
                label="Изменить привычку"
                touchHint="editHabit"
                disabled={busy}
                onPress={() =>
                  navigation.navigate("HabitForm", { habitId: habit.id })
                }
              />
            </View>
          </View>
          <View style={[ui.row, { columnGap: 16 }]}>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              {schedule}
            </Text>
            <DifficultyBadge difficulty={habit.difficulty} labelSize={14} />
            {reward !== null && (
              <View
                accessible
                accessibilityLabel={`Монет за выполнение: ${reward}`}
                style={styles.reward}
              >
                <AppIcon name="coins" size={17} color={colors.coin} />
                <Text
                  style={[
                    ui.caption,
                    { color: colors.coin, fontWeight: "600" },
                  ]}
                >
                  {reward.toLocaleString("ru-RU")}
                </Text>
              </View>
            )}
          </View>
        </View>
        {pause &&
          (pause.start > today || date !== today || pause.resume !== null) && (
            <Text style={[ui.caption, { color: colors.accentText }]}>
              {pause.start > today ? "Пауза начнётся завтра" : "На паузе"}
              {pause.resume &&
                " · Возобновление " + dayTitle(pause.resume, today)}
            </Text>
          )}
        <View style={styles.metrics}>
          <Metric
            icon="streak"
            label="Текущая серия"
            value={String(stats.current)}
          />
          <Metric
            icon="trophy"
            label="Лучшая серия"
            value={String(stats.best)}
          />
          <TouchHint target="streak" />
        </View>
        <View
          onLayout={(event) => {
            calendarY.current = event.nativeEvent.layout.y;
          }}
        >
          <WeekCalendar
            selected={date}
            today={today}
            onSelect={(day) => setDate(day === today ? undefined : day)}
            dayIndicator={(day, selected) => {
              const state = stats.dayStatus(day);
              const color = selected
                ? colors.surface
                : state === "done"
                  ? colors.accentText
                  : colors.secondary;
              return {
                label: dayLabels[state],
                icon: (
                  <View style={styles.indicator}>
                    {state === "done" || state === "missed" ? (
                      <AppIcon
                        name={state === "done" ? "check" : "minus"}
                        color={color}
                        size={15}
                      />
                    ) : state === "planned" ? (
                      <View style={[styles.ring, { borderColor: color }]} />
                    ) : null}
                  </View>
                ),
              };
            }}
          >
            <View
              style={[
                styles.row,
                styles.dateRow,
                { borderTopColor: colors.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[ui.body, { color: colors.text }]}>
                  {dateTitle}
                </Text>
                {status && (
                  <Text style={[ui.caption, { color: colors.secondary }]}>
                    {status}
                  </Text>
                )}
              </View>
              {planned && date <= today && (
                <HabitCompletionControl
                  habit={habit}
                  date={date}
                  today={today}
                />
              )}
            </View>
          </WeekCalendar>
        </View>
        <ActivityGrid
          dayStatus={stats.dayStatus}
          today={today}
          selected={date}
          onSelect={selectFromGrid}
        />
        {!previewDate && (
          <Section title="За всё время">
            <SummaryRow
              label="Всего выполнений"
              value={stats.completions.toLocaleString("ru-RU")}
            />
            {(habit.repeatable || stats.completed !== stats.completions) && (
              <SummaryRow
                label="Дней с отметками"
                value={String(stats.completed)}
              />
            )}
            <SummaryRow
              label="Заработано монет"
              value={earnings?.coins.toLocaleString("ru-RU") ?? "—"}
            />
            <SummaryRow
              label="Получено XP"
              value={earnings?.xp.toLocaleString("ru-RU") ?? "—"}
            />
            {earnings === null && (
              <Text
                accessibilityRole="alert"
                style={[ui.caption, { color: colors.danger }]}
              >
                Не удалось загрузить начисления.
              </Text>
            )}
            {stats.bestDays.length > 0 && (
              <SummaryRow
                label={
                  stats.bestDays.length === 1
                    ? "Самый активный день"
                    : "Самые активные дни"
                }
                value={
                  stats.bestDays.length === 7
                    ? "Все дни поровну"
                    : stats.bestDays.map((day) => day.label).join(", ")
                }
              />
            )}
            <SummaryRow
              label="Дата начала"
              value={formatDate(stats.start, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            />
          </Section>
        )}
      </Content>
    </Screen>
  );
}

function dayTitle(date: string, today: string) {
  return formatDate(date, {
    day: "numeric",
    month: "long",
    ...(date.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
  });
}

function selectedDayStatus(
  habit: Habit,
  date: string,
  today: string,
  planned: boolean,
) {
  if (pauseAt(habit, date)) return "На паузе";
  if (planned) return date > today ? "По плану" : null;
  if (date === today) {
    const next = nextScheduledDate(habit, today);
    return next ? "В следующий раз — " + dayTitle(next, today) : null;
  }
  return date < habit.schedules[0].effectiveFrom
    ? "До начала привычки"
    : "Не запланировано";
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[ui.row, { justifyContent: "space-between" }]}
    >
      <Text style={[ui.caption, { color: colors.secondary }]}>{label}</Text>
      <Text style={[ui.caption, { color: colors.text, fontWeight: "600" }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 4, gap: 12 },
  heading: { paddingBottom: 4, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  reward: { flexDirection: "row", alignItems: "center", gap: 4 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  indicator: { height: 15, justifyContent: "center", alignItems: "center" },
  ring: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
  dateRow: {
    marginHorizontal: 12,
    paddingLeft: 4,
    paddingVertical: 4,
    minHeight: 56,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
