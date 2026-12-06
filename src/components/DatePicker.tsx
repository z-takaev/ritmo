import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button, ui } from "./ui";
import { useTheme } from "../theme/ThemeProvider";
import {
  addDays,
  formatDate,
  localDate,
  monthDates,
  parseDate,
} from "../tasks/dates";

export function DatePicker({
  value,
  onSelect,
  disabled,
  clearLabel = "Без даты",
}: {
  value: string | null;
  onSelect: (date: string | null) => void;
  disabled: boolean;
  clearLabel?: string;
}) {
  const { colors } = useTheme();
  const today = localDate();
  const [month, setMonth] = useState(`${(value ?? today).slice(0, 7)}-01`);
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <View style={styles.shortcuts}>
        {["Сегодня", "Завтра", "Послезавтра"].map((label, offset) => (
          <Button
            key={label}
            label={label}
            selected={value === addDays(today, offset)}
            disabled={disabled}
            onPress={() => onSelect(addDays(localDate(), offset))}
            style={styles.shortcut}
          />
        ))}
      </View>
      <View style={styles.toolbar}>
        <Text
          accessibilityRole="header"
          style={[ui.caption, styles.month, { color: colors.text }]}
        >
          {formatDate(month, { month: "long", year: "numeric" })}
        </Text>
        {([-1, 1] as const).map((direction) => (
          <Pressable
            key={direction}
            accessibilityRole="button"
            accessibilityLabel={
              direction === -1 ? "Предыдущий месяц" : "Следующий месяц"
            }
            disabled={disabled}
            onPress={() => {
              const next = parseDate(month);
              next.setMonth(next.getMonth() + direction);
              setMonth(localDate(next));
            }}
            style={styles.arrow}
          >
            <Ionicons
              name={direction === -1 ? "chevron-back" : "chevron-forward"}
              size={18}
              color={colors.accentText}
            />
          </Pressable>
        ))}
      </View>
      <View style={styles.week}>
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
          <Text key={day} style={[styles.weekday, { color: colors.secondary }]}>
            {day}
          </Text>
        ))}
      </View>
      {monthDates(month).map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((date) => (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityLabel={formatDate(date, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              accessibilityState={{ selected: date === value, disabled }}
              disabled={disabled}
              onPress={() => onSelect(date)}
              style={styles.dayTouch}
            >
              <View
                style={[
                  styles.day,
                  {
                    backgroundColor:
                      date === value ? colors.accentSurface : "transparent",
                  },
                ]}
              >
                <Text
                  style={[
                    ui.caption,
                    {
                      color:
                        date === value
                          ? colors.accentText
                          : date.slice(0, 7) === month.slice(0, 7)
                            ? colors.text
                            : colors.secondary,
                      fontWeight: date === value ? "700" : "400",
                    },
                  ]}
                >
                  {parseDate(date).getDate()}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ))}
      <Button
        label={clearLabel}
        selected={value === null}
        disabled={disabled}
        onPress={() => onSelect(null)}
        tone="plain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 8, borderWidth: 1, borderRadius: 12, gap: 4 },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  shortcut: { paddingHorizontal: 8, paddingVertical: 6, minHeight: 34 },
  toolbar: { flexDirection: "row", alignItems: "center" },
  month: {
    flex: 1,
    textTransform: "capitalize",
    fontWeight: "600",
    paddingLeft: 4,
  },
  arrow: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, paddingVertical: 4 },
  dayTouch: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  day: {
    minWidth: 30,
    minHeight: 32,
    padding: 4,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
