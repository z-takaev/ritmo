import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Section } from "../components/controls";
import { addDays, formatDate, parseDate, weekDates } from "../tasks/dates";
import { useTheme } from "../theme/ThemeProvider";
import { weekdays } from "./model";
import type { HabitDay } from "./details";

export const dayLabels: Record<HabitDay, string> = {
  done: "Выполнено",
  missed: "Пропуск",
  planned: "По плану",
  off: "Выходной",
  beforeStart: "До начала привычки",
};

function calendarWeeks(today: string) {
  const first = addDays(weekDates(today)[0], -77);
  const formatter = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return Array.from({ length: 12 }, (_, week) => {
    const monday = addDays(first, week * 7);
    return {
      month: monday.slice(0, 7),
      label: formatDate(monday, { month: "short" }).replace(".", ""),
      days: weekdays.map((_, day) => {
        const date = addDays(monday, day);
        return { date, label: formatter.format(parseDate(date)) };
      }),
    };
  });
}

export const ActivityGrid = memo(function ActivityGrid({
  dayStatus,
  today,
  selected,
  onSelect,
}: {
  dayStatus: (date: string) => HabitDay;
  today: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  const { colors } = useTheme();
  const weeks = useMemo(() => calendarWeeks(today), [today]);
  const caption = [styles.caption, { color: colors.secondary }];
  const tiles = {
    done: { backgroundColor: colors.accent },
    missed: {
      backgroundColor: colors.accentSurface,
      borderWidth: 1,
      borderColor: colors.secondary,
    },
    planned: { borderWidth: 1, borderColor: colors.accent, borderRadius: 20 },
    off: {
      backgroundColor: colors.secondary,
      width: 5,
      height: 5,
      opacity: 0.7,
    },
    beforeStart: {
      backgroundColor: colors.border,
      width: 5,
      height: 5,
      opacity: 0.45,
    },
  };
  return (
    <Section title="Активность за 12 недель">
      <View style={styles.grid}>
        <View style={styles.axis}>
          <View style={styles.month} />
          {weekdays.map((day) => (
            <View style={styles.weekday} key={day.value}>
              <Text maxFontSizeMultiplier={1.3} style={caption}>
                {day.label}
              </Text>
            </View>
          ))}
        </View>
        {weeks.map(({ month, days, label }, index) => (
          <View key={days[0].date} style={styles.week}>
            <View style={styles.month}>
              {weeks[index - 1]?.month !== month &&
                (index > 0 || weeks[1].month === month) && (
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={[
                      caption,
                      styles.monthText,
                      index >= 10
                        ? { right: 0, textAlign: "right" }
                        : { left: 0 },
                    ]}
                  >
                    {label}
                  </Text>
                )}
            </View>
            {days.map(({ date, label }) => {
              const status = dayStatus(date);
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}, ${dayLabels[status]}`}
                  accessibilityState={{ selected: date === selected }}
                  onPress={() => onSelect(date)}
                  style={({ pressed }) => [
                    styles.cell,
                    {
                      opacity: pressed ? 0.6 : 1,
                      borderColor:
                        date === selected ? colors.text : "transparent",
                    },
                  ]}
                >
                  <View style={[styles.tile, tiles[status]]} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        {(["done", "missed", "planned", "off"] as const).map((status) => (
          <View key={status} style={styles.key}>
            <View style={styles.sample}>
              <View style={[styles.tile, tiles[status]]} />
            </View>
            <Text style={[caption, { flexShrink: 1 }]}>
              {dayLabels[status]}
            </Text>
          </View>
        ))}
      </View>
    </Section>
  );
});

const styles = StyleSheet.create({
  caption: { fontSize: 12, lineHeight: 16 },
  grid: { flexDirection: "row" },
  axis: { width: 28 },
  weekday: { flex: 1, justifyContent: "center" },
  week: { flex: 1, minWidth: 0 },
  month: { height: 24 },
  monthText: { position: "absolute", width: 52, textTransform: "capitalize" },
  cell: {
    width: "100%",
    aspectRatio: 1,
    maxHeight: 36,
    borderWidth: 1.5,
    borderRadius: 6,
    padding: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tile: { width: "100%", height: "100%", borderRadius: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 6 },
  key: {
    flexBasis: "45%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  sample: {
    width: 12,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
