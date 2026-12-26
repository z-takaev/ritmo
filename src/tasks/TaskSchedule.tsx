import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { AppIcon } from "../components/AppIcon";
import { DatePicker } from "../components/DatePicker";
import { usePickers } from "../components/PickerProvider";
import { WeekdayPicker } from "../components/WeekdayPicker";
import { IconButton } from "../components/controls";
import { ui } from "../components/ui";
import { TouchHint } from "../help/TouchHint";
import { useTheme } from "../theme/ThemeProvider";
import { formatDate, localDate, parseDate } from "./dates";
import { scheduleOptions, type Schedule } from "./schedule";

type ScheduleProps = {
  value: string | null;
  schedule: Schedule;
  onChange: (next: Schedule) => void;
  onDate: (date: string | null, close: boolean) => void;
  disabled: boolean;
  editing: boolean;
};

export function TaskSchedule({
  value,
  schedule,
  onChange,
  onDate,
  disabled,
  editing,
}: ScheduleProps) {
  const { chooseDate } = usePickers();
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const start = value ?? localDate();
  const repeats = schedule.mode === "daily" || schedule.mode === "weekly";
  const dateLabel = (date: string) =>
    formatDate(date, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const selectMode = (mode: Schedule["mode"]) => {
    if (mode === schedule.mode) return;
    const recurring = mode === "daily" || mode === "weekly";
    onChange({
      mode,
      dates: mode === "dates" ? [start] : [],
      days: mode === "weekly" ? [parseDate(start).getDay()] : [],
      end: recurring ? schedule.end : null,
    });
    onDate(mode === "single" ? value : start, mode === "single");
  };
  return (
    <View style={{ gap: 8 }}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Как повторять задачу"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
      >
        {scheduleOptions.map(({ value: mode, label }) => {
          if (editing && mode === "dates") return null;
          const selected = schedule.mode === mode;
          return (
            <Pressable
              key={mode}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => selectMode(mode)}
              style={({ pressed }) => ({
                flexBasis: fontScale > 1.15 ? "100%" : "48%",
                flexGrow: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                minHeight: 48,
                padding: 6,
                borderRadius: 12,
                backgroundColor:
                  selected || pressed
                    ? colors.accentSurface
                    : colors.background,
              })}
            >
              {selected && (
                <AppIcon name="check" size={15} color={colors.accentText} />
              )}
              <Text
                style={[
                  ui.caption,
                  {
                    flexShrink: 1,
                    textAlign: "center",
                    color: selected ? colors.accentText : colors.text,
                    fontWeight: selected ? "600" : "500",
                  },
                ]}
              >
                {label}
              </Text>
              {(mode === "dates" || mode === "weekly") && (
                <TouchHint target={mode} />
              )}
            </Pressable>
          );
        })}
      </View>
      {schedule.mode === "dates" && (
        <>
          <Text style={[ui.caption, { color: colors.secondary }]}>
            Отметьте даты в календаре. На каждую дату будет создана отдельная
            задача.
          </Text>
          <DatePicker
            value={value}
            disabled={disabled}
            selectedDates={schedule.dates}
            clearLabel="Очистить"
            onSelect={(date) => {
              const dates = !date
                ? []
                : schedule.dates.includes(date)
                  ? schedule.dates.filter((day) => day !== date)
                  : [...schedule.dates, date].sort();
              onChange({ ...schedule, dates });
              onDate(dates[0] ?? null, false);
            }}
          />
        </>
      )}
      {schedule.mode === "weekly" && (
        <WeekdayPicker
          days={schedule.days}
          disabled={disabled}
          setDays={(days) => onChange({ ...schedule, days })}
        />
      )}
      {repeats && (
        <View
          style={{
            backgroundColor: colors.background,
            borderRadius: 12,
            paddingHorizontal: 12,
          }}
        >
          <Pressable
            accessibilityRole="button"
            disabled={disabled}
            style={[
              ui.row,
              {
                minHeight: 48,
                alignContent: "center",
                justifyContent: "space-between",
              },
            ]}
            onPress={() =>
              chooseDate(
                start,
                (date) => onDate(date, false),
                editing ? "Дата задачи" : "Начало серии",
              )
            }
          >
            <Text style={[ui.caption, { color: colors.secondary }]}>
              {editing ? "Дата задачи" : "Начало"}
            </Text>
            <Text style={[ui.body, { color: colors.accentText }]}>
              {start === localDate() ? "Сегодня" : dateLabel(start)}
            </Text>
          </Pressable>
          <View style={ui.row}>
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              style={[
                ui.row,
                {
                  flex: 1,
                  minHeight: 48,
                  alignContent: "center",
                  justifyContent: "space-between",
                },
              ]}
              onPress={() =>
                chooseDate(
                  schedule.end ?? start,
                  (end) => onChange({ ...schedule, end }),
                  "Окончание серии",
                )
              }
            >
              <Text style={[ui.caption, { color: colors.secondary }]}>
                Окончание
              </Text>
              <Text style={[ui.body, { color: colors.accentText }]}>
                {schedule.end ? dateLabel(schedule.end) : "Бессрочно"}
              </Text>
            </Pressable>
            {schedule.end && (
              <IconButton
                icon="close"
                label="Снять дату окончания"
                tone="plain"
                disabled={disabled}
                onPress={() => onChange({ ...schedule, end: null })}
              />
            )}
          </View>
        </View>
      )}
    </View>
  );
}
