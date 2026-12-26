import { TouchHint } from "../help/TouchHint";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  addDays,
  formatDate,
  localDate,
  monthDates,
  parseDate,
} from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";
import { CalendarDayNumber } from "./CalendarDayNumber";
import { CalendarStar } from "../newYear/Decorations";
import { CalendarTransition } from "./CalendarTransition";
import { IconButton } from "./controls";
import { ui } from "./ui";

export function DatePicker({
  value,
  onSelect,
  disabled,
  selectedDates,
  clearLabel = "Без даты",
}: {
  value: string | null;
  onSelect: (date: string | null) => void;
  disabled: boolean;
  selectedDates?: string[];
  clearLabel?: string | null;
}) {
  const { colors } = useTheme();
  const today = useToday();
  const [month, setMonth] = useState(`${(value ?? today).slice(0, 7)}-01`);
  const shortcuts = [
    { label: "Сегодня", date: today },
    { label: "Завтра", date: addDays(today, 1) },
    ...(clearLabel ? [{ label: clearLabel, date: null }] : []),
  ];
  function changeMonth(direction: number) {
    const next = parseDate(month);
    next.setMonth(next.getMonth() + direction);
    setMonth(localDate(next));
  }
  const monthName = formatDate(month, { month: "long" });
  return (
    <View style={[styles.panel, { backgroundColor: colors.background }]}>
      <View style={[styles.shortcuts, { borderBottomColor: colors.border }]}>
        {shortcuts.map(({ label, date }) => {
          const selected =
            selectedDates && date
              ? selectedDates.includes(date)
              : value === date;
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => onSelect(date)}
              style={styles.shortcut}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.pill,
                    {
                      backgroundColor: selected
                        ? colors.accentSurface
                        : colors.surface,
                      opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.shortcutText,
                      {
                        color: selected ? colors.accentText : colors.text,
                        fontWeight: selected ? "600" : "500",
                      },
                    ]}
                  >
                    {label}
                  </Text>
                  {date && (
                    <TouchHint target={date === today ? "todayShortcut" : "tomorrowShortcut"} />
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.toolbar}>
        <IconButton
          tone="plain"
          icon="previous"
          label="Предыдущий месяц"
          disabled={disabled}
          onPress={() => changeMonth(-1)}
        />
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[ui.sectionTitle, styles.month, { color: colors.text }]}
        >
          {monthName[0].toLocaleUpperCase("ru-RU") + monthName.slice(1)}{" "}
          {parseDate(month).getFullYear()}
        </Text>
        <IconButton
          tone="plain"
          icon="next"
          label="Следующий месяц"
          disabled={disabled}
          onPress={() => changeMonth(1)}
        />
      </View>
      <View style={styles.week}>
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
          <Text
            key={day}
            maxFontSizeMultiplier={1.5}
            style={[styles.weekday, { color: colors.secondary }]}
          >
            {day}
          </Text>
        ))}
      </View>
      <CalendarTransition period={month}>
        {monthDates(month).map((week) => (
          <View key={week[0]} style={styles.week}>
            {week.map((date) => {
              const selected = selectedDates
                ? selectedDates.includes(date)
                : date === value;
              const current = date === today;
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={
                    (current ? "Сегодня, " : "") +
                    formatDate(date, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  }
                  accessibilityState={{ selected, disabled }}
                  disabled={disabled}
                  onPress={() => onSelect(date)}
                  style={({ pressed }) => [
                    styles.dayTouch,
                    {
                      backgroundColor: pressed
                        ? colors.accentSurface
                        : "transparent",
                    },
                  ]}
                >
                  {date === month.slice(0, 8) + "15" && (
                    <TouchHint target="date15" />
                  )}
                  {date === month.slice(0, 8) + "22" && (
                    <TouchHint target="date22" />
                  )}
                  <CalendarDayNumber
                    day={parseDate(date).getDate()}
                    selected={selected}
                    compact
                    muted={date.slice(0, 7) !== month.slice(0, 7)}
                  />
                  <CalendarStar date={date} />
                  {current && !selected && (
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: colors.accentText },
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </CalendarTransition>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 10,
    borderRadius: 18,
  },
  shortcuts: {
    flexDirection: "row",
    gap: 6,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  shortcut: { flex: 1, minHeight: 48, justifyContent: "center" },
  pill: {
    borderRadius: 11,
    minHeight: 36,
    justifyContent: "center",
    paddingVertical: 6,
    paddingHorizontal: 3,
  },
  shortcutText: { fontSize: 13, lineHeight: 19, textAlign: "center" },
  toolbar: { flexDirection: "row", alignItems: "center" },
  month: { flex: 1, textAlign: "center" },
  week: { flexDirection: "row" },
  weekday: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "500",
    paddingBottom: 5,
  },
  dayTouch: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
