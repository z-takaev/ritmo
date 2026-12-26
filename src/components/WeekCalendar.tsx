import { TouchHint } from "../help/TouchHint";
import { CalendarStar } from "../newYear/Decorations";
import { useNewYear } from "../newYear/NewYear";
import { WeekGarland } from "../newYear/WeekGarland";
import { CalendarTransition } from "./CalendarTransition";
import { usePickers } from "./PickerProvider";
import { useMemo, useRef, type ReactNode } from "react";
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import {
  addDays,
  formatDate,
  parseDate,
  shiftCalendarBlock,
  weekDates,
} from "../tasks/dates";
import { useTheme } from "../theme/ThemeProvider";
import { IconButton } from "./controls";
import { Button, ui } from "./ui";

export function WeekCalendar({
  selected,
  today,
  onSelect,
  dayIndicator,
  children,
}: {
  selected: string;
  today: string;
  onSelect: (date: string) => void;
  children?: ReactNode;
  dayIndicator?: (
    date: string,
    selected: boolean,
  ) => { label: string; icon: ReactNode };
}) {
  const { chooseDate } = usePickers();
  const festive = useNewYear();
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const wrap = (width < 350 || fontScale > 1.15) && selected !== today;
  const month = formatDate(selected, { month: "long" });
  const selection = useRef({ selected, onSelect });
  selection.current = { selected, onSelect };
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 16 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderRelease: (_, gesture) => {
          if (
            Math.abs(gesture.dx) < 40 ||
            Math.abs(gesture.dx) < Math.abs(gesture.dy) * 1.5
          )
            return;
          const current = selection.current;
          current.onSelect(
            shiftCalendarBlock(current.selected, gesture.dx < 0 ? 1 : -1),
          );
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [],
  );
  const week = (
    <View style={styles.week} {...swipe.panHandlers}>
      <View
        style={[
          styles.toolbar,
          wrap && { flexWrap: "wrap", justifyContent: "flex-end" },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Выбрать дату: ${formatDate(selected, { day: "numeric", month: "long", year: "numeric" })}`}
          onPress={() => chooseDate(selected, onSelect)}
          style={[styles.heading, wrap && { flexBasis: "100%", flexGrow: 0 }]}
        >
          <Text style={[ui.body, styles.headingText, { color: colors.text }]}>
            {month} {selected.slice(0, 4)}
          </Text>
        </Pressable>
        {selected !== today && (
          <Button
            label="Сегодня"
            tone="plain"
            style={styles.toolbarButton}
            onPress={() => onSelect(today)}
          />
        )}
        {([-1, 1] as const).map((direction) => (
          <IconButton
            key={direction}
            tone="tinted"
            icon={direction === -1 ? "previous" : "next"}
            label={direction === -1 ? "Предыдущая неделя" : "Следующая неделя"}
            onPress={() => onSelect(shiftCalendarBlock(selected, direction))}
          />
        ))}
      </View>
      <CalendarTransition period={weekDates(selected)[0]}>
        <View style={styles.days}>
          {weekDates(selected).map((date) => {
            const indicator = dayIndicator?.(date, date === selected);
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={[
                  formatDate(date, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }),
                  indicator?.label,
                ]
                  .filter(Boolean)
                  .join(", ")}
                accessibilityState={{ selected: date === selected }}
                onPress={() => onSelect(date)}
                style={({ pressed }) => [
                  styles.day,
                  {
                    backgroundColor:
                      date === selected ? colors.accentText : "transparent",
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.weekday,
                    {
                      color:
                        date === selected ? colors.surface : colors.secondary,
                    },
                  ]}
                >
                  {formatDate(date, { weekday: "short" })}
                </Text>

                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    fontWeight:
                      date === selected || date === today ? "700" : "500",
                    fontSize: 16,
                    lineHeight: 22,
                    color:
                      date === selected
                        ? colors.surface
                        : date === today
                          ? colors.accentText
                          : colors.text,
                  }}
                >
                  {parseDate(date).getDate()}
                </Text>
                {indicator?.icon}
                <CalendarStar date={date} />
                {date === addDays(today, -1) && <TouchHint target="past" />}
              </Pressable>
            );
          })}
        </View>
      </CalendarTransition>
    </View>
  );
  return (
    <View style={styles.container}>
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {week}
        {children}
      </View>
      {festive && <WeekGarland />}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { alignSelf: "stretch", minWidth: 0 },
  card: { borderRadius: 18, zIndex: 1 },
  week: { paddingHorizontal: 6, paddingBottom: 10 },
  toolbar: { flexDirection: "row", alignItems: "center", minWidth: 0 },
  heading: {
    paddingLeft: 10,
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    justifyContent: "center",
  },
  headingText: { fontSize: 15, fontWeight: "600", textTransform: "capitalize" },
  toolbarButton: { paddingHorizontal: 8 },
  days: { flexDirection: "row", alignItems: "stretch" },
  day: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 58,
    marginHorizontal: 2,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  weekday: { fontSize: 12 },
});
