import { type PropsWithChildren, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { Button, Content, LoadState, Screen, ui } from "../components/ui";
import { ActivityChart } from "../statistics/ActivityChart";
import { periodFor, shiftPeriod, type PeriodKind } from "../statistics/model";
import { calculateProfileStatistics } from "../statistics/profile";
import { useStatistics } from "../statistics/useStatistics";
import { formatDate } from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

const number = (value: number) =>
  value.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const dateRange = (from: string, to: string) =>
  `${formatDate(from, { day: "numeric", month: "short" })} — ${formatDate(to, { day: "numeric", month: "short", year: "numeric" })}`;

export function ProfileScreen() {
  const today = useToday();
  const { colors } = useTheme();
  const { snapshot, loading, error, reload } = useStatistics(today);
  const [kind, setKind] = useState<PeriodKind>("week");
  const [selected, setSelected] = useState<string | null>(null);
  const period = periodFor(selected ?? today, kind);
  const profile = useMemo(
    () => calculateProfileStatistics(snapshot, period, today, kind),
    [snapshot, period.from, period.to, today, kind],
  );
  const { current, bestDays } = profile;
  const best = bestDays[0];
  const caption = [ui.caption, { color: colors.secondary }];
  return (
    <Screen top={false}>
      <Content onRefresh={reload} contentStyle={styles.content}>
        <Section title="Ваш ритм">
          <View style={ui.row}>
            {(["week", "month"] as const).map((value) => (
              <Button
                key={value}
                label={value === "week" ? "Неделя" : "Месяц"}
                selected={kind === value}
                onPress={() => {
                  setKind(value);
                  setSelected(null);
                }}
              />
            ))}
          </View>
          <View style={styles.period}>
            <Button
              label="‹"
              accessibilityLabel="Предыдущий период"
              onPress={() =>
                setSelected(shiftPeriod(selected ?? today, kind, -1))
              }
            />
            <Text
              style={[ui.caption, styles.periodLabel, { color: colors.text }]}
            >
              {dateRange(period.from, period.to)}
            </Text>
            <Button
              label="›"
              accessibilityLabel="Следующий период"
              disabled={period.to >= today}
              onPress={() =>
                setSelected(shiftPeriod(selected ?? today, kind, 1))
              }
            />
          </View>
          {selected !== null && (
            <Button
              label="Вернуться к текущему периоду"
              tone="plain"
              onPress={() => setSelected(null)}
            />
          )}
        </Section>
        <LoadState
          loading={loading}
          error={error}
          retry={() => void reload()}
        />
        {!loading && !error && (
          <>
            <View style={styles.metrics}>
              <Metric
                label="Задач выполнено"
                value={number(current.taskCompletions)}
              />
              <Metric
                label="Выполнений привычек"
                value={number(current.doneHabits)}
              />
              <Metric
                label="Активных дней"
                value={`${current.activeDays} из ${profile.elapsedDays}`}
              />
              <Metric
                label="Выполнений в день"
                value={number(profile.dailyAverage)}
              />
            </View>
            <Section
              title="Активность по дням"
              subtitle={`Всего выполнений: ${number(profile.completions)}`}
            >
              <ActivityChart days={current.days} today={today} />
              <Text style={caption}>
                Задачи — по дню завершения. Привычки — по дате отметки, каждое
                выполнение отдельно.
              </Text>
              {best ? (
                <View
                  style={[
                    styles.highlight,
                    { backgroundColor: colors.accentSurface },
                  ]}
                >
                  <Text style={[styles.label, { color: colors.accentText }]}>
                    Самый активный день
                  </Text>
                  <Text style={[ui.body, { color: colors.text }]}>
                    {formatDate(best.date, {
                      day: "numeric",
                      month: "long",
                      weekday: "short",
                    })}{" "}
                    · выполнений: {best.tasks + best.habits}
                  </Text>
                  {bestDays.length > 1 && (
                    <Text style={caption}>
                      Дней с таким результатом: {bestDays.length}
                    </Text>
                  )}
                </View>
              ) : (
                <Text style={caption}>
                  Пока нет выполнений за этот период. Первые отметки появятся на
                  графике.
                </Text>
              )}
            </Section>
            <Section title="Монеты за период">
              <View style={styles.earnings}>
                <AppIcon name="coins" color={colors.coin} size={26} />
                <Text style={[styles.total, { color: colors.text }]}>
                  {number(current.earned)}
                </Text>
              </View>
            </Section>
            <Section title="Серии привычек на сегодня">
              {!profile.streaks.length && (
                <Text style={caption}>Пока нет привычек.</Text>
              )}
              {profile.streaks.map((habit) => (
                <View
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
                      <Text style={[ui.caption, { color: colors.accentText }]}>
                        Сейчас: {habit.current}
                      </Text>
                    </View>
                    <Text style={caption}>Рекорд: {habit.best}</Text>
                  </View>
                </View>
              ))}
            </Section>
          </>
        )}
      </Content>
    </Screen>
  );
}

function Section({
  title,
  subtitle,
  children,
}: PropsWithChildren<{ title: string; subtitle?: string }>) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        ui.panel,
        styles.section,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={{ gap: 4 }}>
        <Text
          accessibilityRole="header"
          style={[styles.sectionTitle, { color: colors.text }]}
        >
          {title}
        </Text>
        {subtitle && (
          <Text style={[ui.caption, { color: colors.secondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.metric,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.metricValue, { color: colors.text }]}>{value}</Text>
      <Text style={[ui.caption, { color: colors.secondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  section: { padding: 14, gap: 14, borderRadius: 16 },
  sectionTitle: { fontSize: 17, lineHeight: 23, fontWeight: "600" },
  period: { flexDirection: "row", alignItems: "center", gap: 8 },
  periodLabel: { flex: 1, textAlign: "center" },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: {
    flexGrow: 1,
    flexBasis: "45%",
    minWidth: 120,
    padding: 14,
    borderWidth: 1,
    borderRadius: 16,
    gap: 8,
  },
  metricValue: { fontSize: 25, lineHeight: 32, fontWeight: "700" },
  highlight: { padding: 12, borderRadius: 12, gap: 4 },
  label: { fontSize: 14, lineHeight: 21, fontWeight: "600" },
  earnings: { flexDirection: "row", alignItems: "center", gap: 10 },
  total: { fontSize: 32, fontWeight: "700", flexShrink: 1 },
  habit: { gap: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  streakValues: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  streak: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
});
