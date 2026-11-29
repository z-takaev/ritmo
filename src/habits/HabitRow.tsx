import { difficultyLabels } from "../tasks/model";
import { AppIcon } from "../components/AppIcon";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { DragHandle } from "../components/DragHandle";
import { ui } from "../components/ui";
import { DifficultyBadge } from "../tasks/DifficultyBadge";
import { useTheme } from "../theme/ThemeProvider";
import { useHabits } from "./HabitsProvider";
import { habitStats, isCompleted, isScheduled, type Habit } from "./model";

export function HabitRow({
  habit,
  date,
  today,
  onOpen,
  showStats = false,
  drag,
  interactionDisabled = false,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  habit: Habit;
  date: string;
  today: string;
  onOpen?: () => void;
  showStats?: boolean;
  drag?: () => void;
  interactionDisabled?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMove?: (direction: -1 | 1) => void;
}) {
  const { colors } = useTheme();
  const { busy, setCompleted } = useHabits();
  const done = isCompleted(habit, date);
  const planned = isScheduled(habit, date);
  const disabled = busy || interactionDisabled || date > today || !planned;
  const stats = showStats ? habitStats(habit, today) : null;
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${done ? "Отменить" : "Отметить"} привычку: ${habit.title}`}
        accessibilityState={{ checked: done, disabled }}
        disabled={disabled}
        style={styles.check}
        onPress={() =>
          void setCompleted(habit.id, date, !done).catch((error) =>
            Alert.alert(
              "Не удалось сохранить",
              error instanceof Error ? error.message : "Повторите попытку.",
            ),
          )
        }
      >
        <Ionicons
          name={done ? "checkbox" : "square-outline"}
          size={23}
          color={
            disabled && !done
              ? colors.border
              : done
                ? colors.accent
                : colors.secondary
          }
          accessible={false}
        />
      </Pressable>
      <Pressable
        accessibilityRole={onOpen ? "button" : undefined}
        accessibilityLabel={`${onOpen ? "Открыть привычку: " : ""}${habit.title}. Сложность: ${difficultyLabels[habit.difficulty]}${stats ? `. Выполнений подряд: ${stats.current}` : ""}`}
        disabled={!onOpen || busy || interactionDisabled}
        onPress={onOpen}
        style={styles.details}
      >
        <Text style={[ui.body, { color: colors.text, fontWeight: "500" }]}>
          {habit.title}
        </Text>
        <View style={ui.row}>
          <DifficultyBadge difficulty={habit.difficulty} showLabel={false} />
          {stats && (
            <View
              accessible
              accessibilityLabel={`Выполнений подряд: ${stats.current}`}
              style={styles.streak}
            >
              <AppIcon
                name="streak"
                size={16}
                color={colors.difficultyMedium}
              />
              <Text style={[styles.streakText, { color: colors.secondary }]}>
                {stats.current}
              </Text>
            </View>
          )}
          {!planned && (
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Не запланирована
            </Text>
          )}
        </View>
      </Pressable>
      {drag && (
        <DragHandle
          label={habit.title}
          drag={drag}
          disabled={busy || interactionDisabled}
          canMoveUp={canMoveUp}
          canMoveDown={canMoveDown}
          onMove={onMove}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
    paddingRight: 8,
  },
  check: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  details: { flex: 1, minWidth: 0, minHeight: 48, padding: 8, gap: 4 },
  streak: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 20 },
  streakText: { fontSize: 14, lineHeight: 20, includeFontPadding: false },
});
