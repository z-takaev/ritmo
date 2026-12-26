import { TouchHint } from "../help/TouchHint";
import { CalendarStar } from "../newYear/Decorations";
import { useMemo, useRef, useState } from "react";
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { Project } from "../projects/model";
import { calendarTaskCount, shiftCalendarMonth } from "../tasks/calendar";
import { formatDate, monthDates, parseDate } from "../tasks/dates";
import type { Task } from "../tasks/model";
import { useTheme } from "../theme/ThemeProvider";
import { readableTextColor } from "../theme/contrast";
import { AppIcon } from "./AppIcon";
import { CalendarDayNumber } from "./CalendarDayNumber";
import { CalendarTransition } from "./CalendarTransition";
import { IconButton } from "./controls";
import { Button, ui } from "./ui";
import { usePickers } from "./PickerProvider";
import { taskCalendarLayout } from "./taskCalendarLayout";

export function TaskMonthCalendar({
  selected,
  today,
  tasksByDate,
  projects,
  onSelect,
  onChangeMonth,
  availableHeight,
}: {
  selected: string;
  today: string;
  tasksByDate: ReadonlyMap<string, readonly Task[]>;
  projects: readonly Project[];
  onSelect: (date: string) => void;
  onChangeMonth: (date: string) => void;
  availableHeight: number;
}) {
  const { chooseDate } = usePickers();
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const compact = fontScale > 1.3;
  const [toolbarHeight, setToolbarHeight] = useState(52);
  const [weekdaysHeight, setWeekdaysHeight] = useState(24);
  const weeks = useMemo(() => monthDates(selected), [selected]);
  const layout = taskCalendarLayout(
    availableHeight,
    toolbarHeight,
    weekdaysHeight,
    weeks.length,
    fontScale,
  );
  const month = selected.slice(0, 7);
  const projectColors = useMemo(
    () => new Map(projects.map((project) => [project.id, project.color])),
    [projects],
  );
  const current = useRef({ selected, onChangeMonth });
  current.current = { selected, onChangeMonth };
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
          const { selected: date, onChangeMonth: select } = current.current;
          select(shiftCalendarMonth(date, gesture.dx < 0 ? 1 : -1));
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [],
  );

  return (
    <View>
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface },
          compact && styles.compactToolbar,
        ]}
        onLayout={({ nativeEvent }) =>
          setToolbarHeight(Math.ceil(nativeEvent.layout.height) + 4)
        }
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Выбрать дату. ${formatDate(selected, { month: "long", year: "numeric" })}`}
          onPress={() => chooseDate(selected, onSelect)}
          style={[styles.heading, compact && styles.compactHeading]}
        >
          <View style={styles.monthLabel}>
            <Text
              style={[
                ui.sectionTitle,
                styles.headingText,
                { color: colors.text },
              ]}
            >
              {formatDate(selected, { month: "long" })}
            </Text>
            <Text style={[styles.year, { color: colors.secondary }]}>
              {selected.slice(0, 4)}
            </Text>
          </View>
          <AppIcon name="expand" size={16} color={colors.secondary} />
        </Pressable>
        <View style={styles.actions}>
          <Button
            label="Сегодня"
            tone="plain"
            onPress={() => onSelect(today)}
          />
          {([-1, 1] as const).map((direction) => (
            <IconButton
              tone="tinted"
              key={direction}
              icon={direction === -1 ? "previous" : "next"}
              label={direction === -1 ? "Предыдущий месяц" : "Следующий месяц"}
              onPress={() =>
                onChangeMonth(shiftCalendarMonth(selected, direction))
              }
            />
          ))}
        </View>
      </View>
      <View {...swipe.panHandlers}>
        <View
          style={styles.week}
          onLayout={({ nativeEvent }) =>
            setWeekdaysHeight(Math.ceil(nativeEvent.layout.height))
          }
        >
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
            <Text
              key={day}
              style={[styles.weekday, { color: colors.secondary }]}
            >
              {day}
            </Text>
          ))}
        </View>
        <CalendarTransition period={month}>
          <View style={styles.grid}>
            {weeks.map((week) => (
              <View key={week[0]} style={styles.week}>
                {week.map((date) => {
                  const planned = tasksByDate.get(date) ?? [];
                  const chosen = date === selected;
                  const outside = date.slice(0, 7) !== month;
                  const previewLimit =
                    planned.length <= layout.taskLimit
                      ? layout.taskLimit
                      : layout.overflowTaskLimit;
                  const hidden = Math.max(0, planned.length - previewLimit);
                  return (
                    <Pressable
                      key={date}
                      accessibilityRole="button"
                      accessibilityLabel={`${formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${date === today ? ", сегодня" : ""}. ${calendarTaskCount(planned.length)}${planned.length ? `. ${planned.map((task) => `${task.completedAt ? "Выполнена: " : ""}${task.title}`).join(". ")}` : ""}`}
                      accessibilityHint="Показать полный список задач этого дня под календарём"
                      accessibilityState={{ selected: chosen }}
                      onPress={() => onSelect(date)}
                      style={({ pressed }) => [
                        styles.day,
                        {
                          height: layout.rowHeight,
                          backgroundColor: colors.surface,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <View
                        accessible={false}
                        importantForAccessibility="no-hide-descendants"
                        pointerEvents="none"
                        style={styles.dateNumber}
                      >
                        <CalendarDayNumber
                          dense
                          day={parseDate(date).getDate()}
                          selected={chosen}
                          muted={outside}
                        />
                        <CalendarStar date={date} dense />
                      </View>
                      <View
                        accessible={false}
                        importantForAccessibility="no-hide-descendants"
                        pointerEvents="none"
                        style={[
                          styles.previews,
                          { opacity: outside ? 0.6 : 1 },
                        ]}
                      >
                        {planned.slice(0, previewLimit).map((task) => {
                          const projectColor =
                            task.projectId == null
                              ? undefined
                              : projectColors.get(task.projectId);
                          const backgroundColor =
                            projectColor ?? colors.accentText;
                          return (
                            <View
                              key={task.id}
                              style={[
                                styles.preview,
                                {
                                  backgroundColor,
                                },
                              ]}
                            >
                              <Text
                                numberOfLines={1}
                                ellipsizeMode="tail"
                                style={[
                                  styles.previewText,
                                  {
                                    color: readableTextColor(backgroundColor),
                                    textDecorationLine: task.completedAt
                                      ? "line-through"
                                      : "none",
                                  },
                                ]}
                              >
                                {task.title}
                              </Text>
                            </View>
                          );
                        })}
                        {hidden > 0 && (
                          <Text
                            numberOfLines={1}
                            style={[styles.more, { color: colors.secondary }]}
                          >
                            ещё {hidden}
                          </Text>
                        )}
                      </View>
                      {date === today && <TouchHint target="calendarToday" />}
                      {date === month + "-18" && (
                        <TouchHint target="calendarDay" />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </CalendarTransition>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    borderRadius: 16,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  compactToolbar: { flexWrap: "wrap" },
  heading: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  headingText: { flexShrink: 1, textTransform: "capitalize" },
  monthLabel: { flexShrink: 1 },
  year: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  compactHeading: { flexBasis: "100%" },
  actions: { flexDirection: "row", alignItems: "center", marginLeft: "auto" },
  week: { flexDirection: "row", gap: 3 },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, paddingVertical: 5 },
  grid: { gap: 3 },
  day: {
    flex: 1,
    minWidth: 0,
    borderRadius: 7,
    paddingTop: 2,
    paddingBottom: 2,
    overflow: "hidden",
  },
  dateNumber: { alignItems: "center", marginBottom: 2 },
  previews: { gap: 1 },
  preview: {
    borderRadius: 2,
    paddingHorizontal: 2,
    minWidth: 0,
  },
  previewText: { fontSize: 11, lineHeight: 14, includeFontPadding: false },
  more: { fontSize: 10, lineHeight: 14, includeFontPadding: false },
});
