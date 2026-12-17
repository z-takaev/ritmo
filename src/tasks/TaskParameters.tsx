import { type ReactNode, useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { AppIcon, type AppIconName } from "../components/AppIcon";
import { FormChip } from "../components/FormChip";
import { ui } from "../components/ui";
import {
  matrixGroupLabel,
  matrixQuadrants,
  type MatrixGroup,
} from "../matrix/model";
import type { Project } from "../projects/model";
import { useTheme } from "../theme/ThemeProvider";
import { addDays, formatDate } from "./dates";
import { DifficultyBadge } from "./DifficultyBadge";
import type { Difficulty } from "./model";
import { scheduleLabel, type Schedule } from "./TaskSchedule";
import { useToday } from "./useToday";

const labels = {
  date: "Дата задачи",
  repeat: "Повторение",
  reminder: "Напоминание",
  difficulty: "Сложность",
  project: "Проект",
  matrix: "Матрица Эйзенхауэра",
};
const buttonLabels: Record<keyof typeof labels, string> = {
  date: "Дата",
  repeat: "Повтор",
  reminder: "Напомнить",
  difficulty: labels.difficulty,
  project: labels.project,
  matrix: "Матрица",
};

export type TaskPicker = Exclude<keyof typeof labels, "reminder">;
const difficultyText: Record<Difficulty, string> = {
  low: "Низкая",
  medium: "Средняя",
  high: "Высокая",
};

type Parameter = {
  key: keyof typeof labels;
  icon: AppIconName | "difficulty";
  value: string;
  display?: string;
  selected: boolean;
  disabled?: boolean;
};

type Props = {
  date: string | null;
  dateChosen: boolean;
  difficultyChosen: boolean;
  schedule: Schedule;
  reminder: string | null;
  difficulty: Difficulty;
  project?: Project;
  matrix: MatrixGroup;
  matrixVisible: boolean;
  completed: boolean;
  disabled: boolean;
  children: ReactNode;
  picker: TaskPicker | null;
  onToggle: (key: TaskPicker) => void;
  onReminder: () => void;
};

export function TaskParameters({
  children,
  dateChosen,
  difficultyChosen,
  date,
  schedule,
  reminder,
  difficulty,
  project,
  matrix,
  matrixVisible,
  completed,
  disabled,
  picker,
  onToggle,
  onReminder,
}: Props) {
  const { colors } = useTheme();
  const today = useToday();
  const { fontScale, width } = useWindowDimensions();
  const [availableWidth, setAvailableWidth] = useState(width - 32);
  const compact = availableWidth / fontScale < 360;
  const narrow = availableWidth / fontScale < 316;
  const buttonWidth = Math.max(
    98 * fontScale,
    Math.min(128 * fontScale, (availableWidth + 6) / 3),
  );
  const difficultyColor = {
    low: colors.accentText,
    medium: colors.difficultyMedium,
    high: colors.difficultyHigh,
  }[difficulty];
  const [hint, setHint] = useState<Parameter["key"] | null>(null);
  useEffect(() => {
    if (!hint) return;
    const timeout = setTimeout(() => setHint(null), 1800);
    return () => clearTimeout(timeout);
  }, [hint]);

  const multiple = schedule.mode === "dates";
  const repeat = scheduleLabel(schedule);
  const day = !date
    ? "Без даты"
    : date === today
      ? "Сегодня"
      : date === addDays(today, 1)
        ? "Завтра"
        : formatDate(date, {
            day: "numeric",
            month: "short",
            ...(date.slice(0, 4) !== today.slice(0, 4) && {
              year: "numeric",
            }),
          });
  const quadrant =
    matrixVisible && matrixQuadrants.find((item) => item.value === matrix);
  const recurring = schedule.mode === "daily" || schedule.mode === "weekly";
  const until =
    recurring && schedule.end
      ? `до ${formatDate(schedule.end, {
          day: "numeric",
          month: "short",
          ...(schedule.end.slice(0, 4) !== today.slice(0, 4) && {
            year: "numeric",
          }),
        })}`
      : null;
  const repeatDisplay = multiple
    ? `Дат: ${schedule.dates.length}`
    : schedule.mode === "daily" || schedule.days.length === 7
      ? "Ежедневно"
      : schedule.mode === "weekly" && schedule.days.length > 3
        ? `${repeat.split(", ").slice(0, 2).join(", ")} +${schedule.days.length - 2}`
        : repeat;
  const timingButtons: Parameter[] = [
    {
      key: "date",
      icon: "today",
      value: day,
      display:
        date &&
        date !== today &&
        date !== addDays(today, 1) &&
        date.slice(0, 4) !== today.slice(0, 4)
          ? formatDate(date, {
              day: "2-digit",
              month: "2-digit",
              year: "2-digit",
            })
          : day,
      selected:
        !!date && (dateChosen || date !== today || schedule.mode !== "single"),
    },
    {
      key: "repeat",
      icon: "repeat",
      value: until ? `${repeat}, ${until}` : repeat,
      display: repeatDisplay,
      selected: schedule.mode !== "single",
      disabled: completed,
    },
    {
      key: "reminder",
      icon: "bell",
      value: reminder ?? (date ? "Выключено" : "Сначала выберите дату"),
      selected: !!reminder,
      disabled: completed || !date,
    },
  ];
  const detailButtons: Parameter[] = [
    {
      key: "difficulty",
      icon: "difficulty",
      value: difficultyText[difficulty],
      selected: difficultyChosen,
    },
    {
      key: "project",
      icon: "projects",
      value: project?.title ?? "Без проекта",
      selected: !!project,
    },
  ];
  if (matrixVisible)
    detailButtons.push({
      key: "matrix",
      icon: "matrix",
      value: matrix ? matrixGroupLabel(matrix) : "Не выбрано",
      display: quadrant ? quadrant.numeral : undefined,
      selected: !!matrix,
    });

  function renderGroup(buttons: Parameter[]) {
    const groupHint = buttons.find((button) => button.key === hint);
    return (
      <View style={styles.group}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.row}
        >
          {buttons.map(
            ({ key, icon, value, display, selected, disabled: inactive }) => (
              <View key={key} style={{ width: buttonWidth }}>
                <FormChip
                  compact={compact}
                  accessibilityLabel={`${labels[key]}: ${value}`}
                  disabled={disabled || inactive}
                  expanded={key === "reminder" ? undefined : picker === key}
                  selected={selected}
                  onLongPress={() => setHint(key)}
                  onPress={() => {
                    setHint(null);
                    if (key === "reminder") onReminder();
                    else onToggle(key === "date" && multiple ? "repeat" : key);
                  }}
                >
                  {icon === "difficulty" ? (
                    <View importantForAccessibility="no-hide-descendants">
                      <DifficultyBadge
                        difficulty={difficulty}
                        showLabel={false}
                        labelSize={12}
                      />
                    </View>
                  ) : (
                    <View style={{ flexShrink: 0 }}>
                      <AppIcon
                        name={icon}
                        size={narrow ? 14 : compact ? 15 : 17}
                        color={
                          key === "project" && project
                            ? project.color
                            : colors.accentText
                        }
                      />
                    </View>
                  )}
                  <Text
                    numberOfLines={1}
                    style={{
                      flexShrink: 1,
                      fontWeight: "600",
                      fontSize: narrow ? 11 : compact ? 12 : 13,
                      color:
                        key === "difficulty" && selected
                          ? difficultyColor
                          : key === "matrix" && quadrant
                            ? colors[quadrant.color]
                            : selected || picker === key
                              ? colors.accentText
                              : colors.text,
                    }}
                  >
                    {selected ? (display ?? value) : buttonLabels[key]}
                  </Text>
                </FormChip>
              </View>
            ),
          )}
        </ScrollView>
        {groupHint && (
          <Text
            accessibilityLiveRegion="polite"
            style={[ui.caption, { color: colors.secondary }]}
          >
            {labels[groupHint.key]}: {groupHint.value}
          </Text>
        )}
        {picker && buttons.some((button) => button.key === picker) && (
          <View style={styles.options}>{children}</View>
        )}
      </View>
    );
  }

  return (
    <View
      style={styles.groups}
      onLayout={({ nativeEvent }) =>
        setAvailableWidth(nativeEvent.layout.width)
      }
    >
      {renderGroup(timingButtons)}
      {renderGroup(detailButtons)}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 2 },
  group: { gap: 2 },
  row: { flexGrow: 0, marginHorizontal: -3 },
  options: { marginVertical: 6 },
});
