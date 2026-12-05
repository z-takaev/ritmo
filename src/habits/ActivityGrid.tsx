import { StyleSheet, Text, View } from "react-native";
import { memo } from "react";

import { addDays, formatDate, weekDates } from "../tasks/dates";
import { useTheme } from "../theme/ThemeProvider";
import { isCompleted, isScheduled, trackingStart, type Habit } from "./model";

export const ActivityGrid = memo(function ActivityGrid({
  habit,
  today,
}: {
  habit: Habit;
  today: string;
}) {
  const { colors } = useTheme();
  const first = addDays(weekDates(today)[0], -77);
  const start = trackingStart(habit);
  return (
    <View style={styles.wrapper}>
      <Text style={[styles.caption, { color: colors.secondary }]}>
        Последние 12 недель
      </Text>
      <View style={styles.grid}>
        {Array.from({ length: 12 }, (_, week) => (
          <View key={week} style={styles.week}>
            {Array.from({ length: 7 }, (_, day) => {
              const date = addDays(first, week * 7 + day);
              const done = isCompleted(habit, date);
              const planned = date >= start && isScheduled(habit, date);
              const future = date > today;
              return (
                <View
                  key={date}
                  accessible
                  accessibilityLabel={`${formatDate(date, { day: "numeric", month: "long", year: "numeric" })}: ${future ? "будущая дата" : done ? "выполнено" : planned ? "не выполнено" : "не запланировано"}`}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: done
                        ? colors.accent
                        : planned
                          ? colors.accentSurface
                          : colors.background,
                      borderColor: colors.border,
                      opacity: future ? 0.25 : 1,
                    },
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>
      <Text style={[styles.caption, { color: colors.secondary }]}>
        Синий — выполнено · светлый — без отметки
      </Text>
    </View>
  );
});
const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  grid: { flexDirection: "row", gap: 4 },
  week: { gap: 4 },
  cell: { width: 16, height: 16, borderRadius: 4, borderWidth: 1 },
  caption: { fontSize: 13 },
});
