import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParams } from "../navigation/types";
import { Metric } from "../components/Metric";
import { AppIcon } from "../components/AppIcon";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChoiceGroup, IconButton, Section } from "../components/controls";
import { Button, Content, LoadState, Screen, ui } from "../components/ui";
import { ActivityChart } from "../statistics/ActivityChart";
import { periodFor, shiftPeriod, type PeriodKind } from "../statistics/model";
import { calculateProfileStatistics } from "../statistics/profile";
import { levelProgress } from "../statistics/experience";
import { useStatistics } from "../statistics/useStatistics";
import { formatDate } from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

const number = (value: number) =>
  value.toLocaleString("ru-RU", { maximumFractionDigits: 0 });
const dateRange = (from: string, to: string) => {
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${formatDate(from, { day: "numeric", ...(!sameMonth && { month: "short" }), ...(from.slice(0, 4) !== to.slice(0, 4) && { year: "numeric" }) })}–${formatDate(to, { day: "numeric", month: "short", year: "numeric" })}`;
};

export function ProfileScreen() {
  const today = useToday();
  const statistics = useStatistics(today);
  return <ProfileContent today={today} {...statistics} />;
}

export function ProfileContent({
  today,
  snapshot,
  previewPeriod,
  loading,
  error,
  reload,
}: ReturnType<typeof useStatistics> & {
  today: string;
  previewPeriod?: PeriodKind;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { colors } = useTheme();
  const [selectedKind, setKind] = useState<PeriodKind>("week");
  const kind = previewPeriod ?? selectedKind;
  const [selected, setSelected] = useState<string | null>(null);
  const period = periodFor(selected ?? today, kind);
  const profile = useMemo(
    () => calculateProfileStatistics(snapshot, period, today, kind),
    [snapshot, period.from, period.to, today, kind],
  );
  const { current } = profile;
  const xp = levelProgress(snapshot.experience ?? 0);
  const [allStreaks, setAllStreaks] = useState(false);
  const changePeriod = (direction: -1 | 1) => {
    if (direction === 1 && period.to >= today) return;
    setSelected(shiftPeriod(selected ?? today, kind, direction));
  };
  const caption = [ui.caption, { color: colors.secondary }];
  return (
    <Screen top={false}>
      <Content onRefresh={reload} contentStyle={styles.content}>
        {!loading && !error && (
          <View
            style={[ui.panel, { backgroundColor: colors.surface, gap: 8 }]}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Уровень ${xp.level}`}
            accessibilityValue={{
              min: 0,
              max: xp.required,
              now: xp.earned,
              text: `${xp.earned} из ${xp.required} XP`,
            }}
          >
            <View style={[ui.row, { justifyContent: "space-between" }]}>
              <View style={[ui.row, { gap: 6 }]}>
                <AppIcon name="level" size={20} color={colors.accentText} />
                <Text style={[ui.sectionTitle, { color: colors.text }]}>
                  Уровень {xp.level}
                </Text>
              </View>
              <Text style={[ui.caption, { color: colors.accentText }]}>
                {xp.earned} / {xp.required} XP
              </Text>
            </View>
            <View
              style={{
                height: 5,
                borderRadius: 3,
                backgroundColor: colors.border,
              }}
            >
              <View
                style={{
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: colors.accentText,
                  width: `${(100 * xp.earned) / xp.required}%`,
                }}
              />
            </View>
          </View>
        )}
        <View
          style={[styles.periodPicker, { backgroundColor: colors.surface }]}
        >
          <ChoiceGroup
            label="Период статистики"
            options={[
              { value: "week", label: "Неделя", touchHint: "week" },
              { value: "month", label: "Месяц", touchHint: "month" },
            ]}
            value={kind}
            onChange={(value) => {
              setKind(value);
              setSelected(null);
            }}
          />
          <View style={styles.period}>
            <IconButton
              tone="plain"
              icon="previous"
              label="Предыдущий период"
              onPress={() => changePeriod(-1)}
            />
            <Text
              style={[ui.caption, styles.periodLabel, { color: colors.text }]}
            >
              {kind === "month"
                ? formatDate(period.from, { month: "long", year: "numeric" })
                : dateRange(period.from, period.to)}
            </Text>
            <IconButton
              tone="plain"
              icon="next"
              label="Следующий период"
              disabled={period.to >= today}
              onPress={() => changePeriod(1)}
            />
          </View>
          {period.from !== periodFor(today, kind).from && (
            <Button
              label={kind === "week" ? "Текущая неделя" : "Текущий месяц"}
              tone="plain"
              onPress={() => setSelected(null)}
            />
          )}
        </View>
        <LoadState
          loading={loading}
          error={error}
          retry={() => void reload()}
        />
        {!loading && !error && (
          <>
            <View style={styles.metrics}>
              <Metric
                icon="tasks"
                label="Задачи"
                accessibilityLabel="Задач выполнено"
                value={number(current.taskCompletions)}
              />
              {!previewPeriod && (
                <Metric
                  icon="habits"
                  label="Привычки"
                  accessibilityLabel="Выполнений привычек"
                  value={number(current.doneHabits)}
                />
              )}
            </View>
            <Section
              title="Активность по дням"
              subtitle={`Всего выполнений: ${number(profile.completions)}`}
            >
              <ActivityChart
                key={`${period.from}:${period.to}`}
                onDay={
                  previewPeriod
                    ? undefined
                    : (date) =>
                        navigation.navigate("ActivityReport", {
                          date,
                          mode: "day",
                        })
                }
                showLegend={!previewPeriod}
                days={current.days}
                today={today}
                onShift={changePeriod}
              />
              {!previewPeriod && kind === "week" && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    navigation.navigate("ActivityReport", {
                      date: period.from,
                      mode: "week",
                    })
                  }
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    alignSelf: "flex-start",
                    minHeight: 48,
                    gap: 4,
                  }}
                >
                  <Text
                    style={[
                      ui.caption,
                      { color: colors.accentText, fontWeight: "500" },
                    ]}
                  >
                    Итоги недели
                  </Text>
                  <AppIcon name="next" size={14} color={colors.accentText} />
                </Pressable>
              )}
            </Section>
            {!previewPeriod && (
              <Section title="Серии привычек на сегодня">
                {!profile.streaks.length && (
                  <Text style={caption}>Добавь привычку, чтобы следить за своей серией.</Text>
                )}
                {(allStreaks
                  ? profile.streaks
                  : profile.streaks.slice(0, 3)
                ).map((habit) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${habit.title}. Сейчас: ${habit.current}. Рекорд: ${habit.best}`}
                    accessibilityHint="Открыть подробности привычки"
                    onPress={() =>
                      navigation.navigate("HabitDetail", { habitId: habit.id })
                    }
                    key={habit.id}
                    style={[styles.habit, { borderColor: colors.border }]}
                  >
                    <Text style={[styles.label, { color: colors.text }]}>
                      {habit.title}
                    </Text>
                    <View style={styles.streakValues}>
                      <View
                        style={[
                          styles.streak,
                          { backgroundColor: colors.accentSurface },
                        ]}
                      >
                        <Text
                          style={[ui.caption, { color: colors.accentText }]}
                        >
                          Сейчас: {habit.current}
                        </Text>
                      </View>
                      <Text style={caption}>Рекорд: {habit.best}</Text>
                    </View>
                  </Pressable>
                ))}
                {profile.streaks.length > 3 && (
                  <Button
                    tone="plain"
                    label={
                      allStreaks
                        ? "Свернуть"
                        : `Все привычки · ${profile.streaks.length}`
                    }
                    onPress={() => setAllStreaks(!allStreaks)}
                  />
                )}
              </Section>
            )}
          </>
        )}
      </Content>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingTop: 8 },
  periodPicker: { gap: 4, padding: 8, borderRadius: 16, alignItems: "center" },
  period: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  periodLabel: { fontWeight: "500", flex: 1, textAlign: "center" },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  label: { fontSize: 14, lineHeight: 21, fontWeight: "600" },
  habit: { gap: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  streakValues: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  streak: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
});
