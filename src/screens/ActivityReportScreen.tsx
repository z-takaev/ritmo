import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo } from "react";
import { View, Text } from "react-native";
import { BottomSheet } from "../components/BottomSheet";
import { AppIcon } from "../components/AppIcon";
import { LoadState, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { activityReport } from "../statistics/report";
import { useStatistics } from "../statistics/useStatistics";
import { formatDate } from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function ActivityReportScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "ActivityReport">) {
  const today = useToday();
  const { date, mode } = route.params;
  const { snapshot, loading, error, reload } = useStatistics(today, true);
  const report = useMemo(
    () => activityReport(snapshot, date, mode, today),
    [snapshot, date, mode, today],
  );
  const { stats, tasks, habits, xp, purchases, records, bestDays } = report;
  const { colors } = useTheme();
  const weekly = mode === "week";
  const label = (date: string) =>
    formatDate(date, { day: "numeric", month: "short", year: "numeric" });
  const metrics: [string, number][] = [
    ["Выполнено задач", stats.taskCompletions],
    ["Выполнений привычек", stats.doneHabits],
    ["Получено монет", stats.earned],
    ["Получено XP", xp],
  ];
  if (weekly)
    metrics.push(
      ["Активных дней", stats.activeDays],
      ["Куплено наград", purchases],
      ["Новых рекордов серий", records.length],
    );
  const items = [
    ...tasks.map((task) => ({ key: "t" + task.id, label: task.title })),
    ...habits.map((habit) => ({
      key: "h" + habit.id,
      label: habit.title + (habit.count > 1 ? " ×" + habit.count : ""),
    })),
  ];
  return (
    <BottomSheet
      title={weekly ? "Итоги недели" : "Итоги дня"}
      icon="profile"
      onClose={navigation.goBack}
    >
      <Text style={[ui.sectionTitle, { color: colors.text }]}>
        {weekly ? label(report.from) + " – " + label(report.end) : label(date)}
      </Text>
      <LoadState loading={loading} error={error} retry={() => void reload()} />
      {!loading && !error && (
        <>
          <View
            style={{
              backgroundColor: colors.background,
              borderRadius: 14,
              padding: 14,
              gap: 12,
            }}
          >
            {metrics.map(([label, value]) => (
              <View
                key={label}
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <Text style={[ui.body, { color: colors.secondary, flex: 1 }]}>
                  {label}
                </Text>
                <Text
                  style={[
                    ui.body,
                    { fontWeight: "600", color: colors.text, flexShrink: 1 },
                  ]}
                >
                  {value.toLocaleString("ru-RU")}
                </Text>
              </View>
            ))}
          </View>
          {weekly && bestDays.length > 0 && (
            <Text style={[ui.body, { color: colors.text }]}>
              Больше всего выполнений ·{" "}
              {bestDays
                .map((day) =>
                  formatDate(day.date, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  }),
                )
                .join(", ")}
            </Text>
          )}
          {weekly && records.length > 0 && (
            <Text style={[ui.body, { color: colors.accentText }]}>
              Новые рекорды · {records.map((h) => h.title).join(", ")}
            </Text>
          )}
          {!items.length && (
            <Text style={[ui.body, { color: colors.secondary }]}>
              {weekly
                ? "За эту неделю нет отметок."
                : "За этот день нет отметок."}
            </Text>
          )}
          {!weekly &&
            items.map((item) => (
              <View
                key={item.key}
                style={{ flexDirection: "row", gap: 10, alignItems: "center" }}
              >
                <AppIcon name="check" color={colors.accentText} size={18} />
                <Text style={[ui.body, { flex: 1, color: colors.text }]}>
                  {item.label}
                </Text>
              </View>
            ))}
        </>
      )}
    </BottomSheet>
  );
}
