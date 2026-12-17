import type { RepeatRule } from "./model";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { IconButton } from "../components/controls";
import { AppIcon } from "../components/AppIcon";
import { weekdays } from "../habits/model";
import { DatePicker } from "../components/DatePicker";
import { WeekdayPicker } from "../components/WeekdayPicker";
import { chooseDate } from "../components/WeekCalendar";
import { ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { formatDate, localDate, parseDate } from "./dates";

export type Schedule = {
  mode: "single" | "dates" | "daily" | "weekly";
  dates: string[];
  days: number[];
  end: string | null;
};

const single: Schedule = { mode: "single", dates: [], days: [], end: null };
export function scheduleFromRule(rule?: RepeatRule): Schedule {
  if (!rule) return single;
  return {
    ...single,
    mode: rule.weekdays.length === 7 ? "daily" : "weekly",
    days: rule.weekdays,
    end: rule.endDate,
  };
}
export function ruleFromSchedule(schedule: Schedule): RepeatRule | undefined {
  if (schedule.mode === "weekly" || schedule.mode === "daily")
    return {
      weekdays:
        schedule.mode === "daily"
          ? [0, 1, 2, 3, 4, 5, 6]
          : [...schedule.days].sort(),
      endDate: schedule.end,
    };
}
const options = [
  { value: "single", label: "Не повторять" },
  { value: "dates", label: "Несколько дат" },
  { value: "daily", label: "Каждый день" },
  { value: "weekly", label: "По дням недели" },
] as const;

export function scheduleLabel(schedule: Schedule) {
  if (schedule.mode === "dates")
    return `Дат выбрано · ${schedule.dates.length}`;
  if (schedule.mode === "weekly" && schedule.days.length) {
    if (schedule.days.length === 7) return "Каждый день";
    return weekdays
      .filter((day) => schedule.days.includes(day.value))
      .map((day) => day.label)
      .join(", ");
  }
  return options.find((item) => item.value === schedule.mode)!.label;
}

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
        {options.map(({ value: mode, label }) => {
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
            onPress={() => chooseDate(start, (date) => onDate(date, false))}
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
                chooseDate(schedule.end ?? start, (end) =>
                  onChange({ ...schedule, end }),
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
