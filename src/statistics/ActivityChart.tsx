import { useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, Text, View } from "react-native";
import { ui } from "../components/ui";
import { formatDate } from "../tasks/dates";
import { useTheme } from "../theme/ThemeProvider";

export function ActivityChart({
  days,
  today,
  onShift,
  showLegend = true,
  onDay,
}: {
  days: { date: string; tasks: number; habits: number }[];
  today: string;
  onDay?: (date: string) => void;
  showLegend?: boolean;
  onShift?: (direction: -1 | 1) => void;
}) {
  const { colors } = useTheme();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const selectedDay = days.find((day) => day.date === selectedDate);
  const shift = useRef(onShift);
  shift.current = onShift;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 16 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderRelease: (_, gesture) => {
          if (
            Math.abs(gesture.dx) >= 40 &&
            Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5
          )
            shift.current?.(gesture.dx < 0 ? 1 : -1);
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [],
  );
  const maximum = Math.max(1, ...days.map((day) => day.tasks + day.habits));
  const weekly = days.length === 7;
  return (
    <View style={{ gap: 8 }} {...swipe.panHandlers}>
      {showLegend && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
          {(
            [
              ["Задачи", colors.accent],
              ["Привычки", colors.secondary],
            ] as const
          ).map(([label, color]) => (
            <View
              key={label}
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  backgroundColor: color,
                }}
              />
              <Text style={[ui.caption, { color: colors.secondary }]}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      )}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          height: 104,
          gap: weekly ? 8 : 3,
        }}
      >
        {days.map((day) => (
          <Pressable
            key={day.date}
            accessibilityRole="button"
            accessibilityState={{
              selected: day.date === selectedDate,
              disabled: day.date > today,
            }}
            disabled={day.date > today}
            onPress={() =>
              onDay ? onDay(day.date) : setSelectedDate(day.date)
            }
            accessibilityLabel={`${formatDate(day.date)}: ${day.date > today ? "будущий день" : `задачи: ${day.tasks}, привычки: ${day.habits}`}`}
            style={{
              flex: 1,
              minWidth: 0,
              height: "100%",
              justifyContent: "flex-end",
              gap: 2,
            }}
          >
            <View
              style={{
                height: Math.max(2, ((day.tasks + day.habits) / maximum) * 96),
                backgroundColor: colors.border,
                borderRadius: 3,
                opacity:
                  day.date === selectedDate || day.tasks + day.habits
                    ? 1
                    : 0.25,
                borderWidth: day.date === selectedDate ? 1 : 0,
                borderColor: colors.text,
                overflow: "hidden",
                justifyContent: "flex-end",
              }}
            >
              {!!day.habits && (
                <View
                  style={{
                    flex: day.habits,
                    backgroundColor: colors.secondary,
                  }}
                />
              )}
              {!!day.tasks && (
                <View
                  style={{ flex: day.tasks, backgroundColor: colors.accent }}
                />
              )}
            </View>
          </Pressable>
        ))}
      </View>
      {selectedDay && (
        <Text
          accessibilityLiveRegion="polite"
          style={[ui.caption, { color: colors.text }]}
        >
          {formatDate(selectedDay.date)} · Задачи: {selectedDay.tasks} ·
          Привычки: {selectedDay.habits}
        </Text>
      )}
      <View
        accessible={false}
        style={{ flexDirection: "row", justifyContent: "space-between" }}
      >
        {weekly ? (
          days.map((day) => (
            <Text
              key={day.date}
              style={[
                ui.caption,
                { flex: 1, textAlign: "center", color: colors.secondary },
              ]}
            >
              {formatDate(day.date, { weekday: "short" })}
            </Text>
          ))
        ) : (
          <>
            <Text style={[ui.caption, { color: colors.secondary }]}>1</Text>
            <Text style={[ui.caption, { color: colors.secondary }]}>15</Text>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              {Number(days.at(-1)?.date.slice(-2))}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
