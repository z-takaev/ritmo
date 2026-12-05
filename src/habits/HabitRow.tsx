import { useDragActivation } from "../components/DragActivation";
import { useMemo } from "react";
import { randomUUID } from "expo-crypto";
import { SwipeToDelete } from "../components/SwipeToDelete";
import { difficultyLabels } from "../tasks/model";
import { AppIcon } from "../components/AppIcon";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { reorderAccessibility } from "../components/ReorderableCollection";
import { ui } from "../components/ui";
import { DifficultyBadge } from "../tasks/DifficultyBadge";
import { useTheme } from "../theme/ThemeProvider";
import { useHabits } from "./HabitsProvider";
import {
  completionCount,
  habitStats,
  isCompleted,
  isScheduled,
  type Habit,
} from "./model";

export function HabitRow({
  habit,
  date,
  today,
  onOpen,
  showStats = false,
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
  interactionDisabled?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMove?: (direction: -1 | 1) => void;
}) {
  const { colors } = useTheme();
  const dragActivation = useDragActivation();
  const { busy, setCompleted, setCount, remove } = useHabits();
  const count = completionCount(habit, date);
  const done = isCompleted(habit, date);
  const planned = isScheduled(habit, date);
  const disabled = busy || interactionDisabled || date > today || !planned;
  const changeCount = (delta: -1 | 1) => {
    if (disabled || (delta === -1 && count === 0)) return;
    void setCount(habit.id, date, count + delta, count, randomUUID()).catch(
      (error: unknown) =>
        Alert.alert(
          "Не удалось сохранить",
          error instanceof Error ? error.message : "Повторите попытку.",
        ),
    );
  };
  const stats = useMemo(
    () => (showStats ? habitStats(habit, today) : null),
    [habit, today, showStats],
  );
  return (
    <SwipeToDelete
      label={habit.title}
      disabled={busy || interactionDisabled}
      onDelete={() =>
        void remove(habit.id).catch(() =>
          Alert.alert("Ошибка", "Не удалось удалить. Повторите попытку."),
        )
      }
    >
      <View
        accessible={false}
        style={[
          styles.row,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {habit.repeatable ? (
          <View style={styles.leadingSpace} accessible={false} />
        ) : (
          <Pressable
            {...dragActivation}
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
        )}
        <Pressable
          {...dragActivation}
          accessibilityRole={onOpen ? "button" : undefined}
          accessibilityLabel={`${onOpen ? "Открыть привычку: " : ""}${habit.title}. Сложность: ${difficultyLabels[habit.difficulty]}${stats ? `. Выполнений подряд: ${stats.current}` : ""}`}
          disabled={!onOpen || busy || interactionDisabled}
          {...reorderAccessibility({
            canMoveUp,
            canMoveDown,
            onMove,
            disabled: busy || interactionDisabled,
          })}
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

        {habit.repeatable && (
          <View style={styles.counter}>
            <Pressable
              {...dragActivation}
              accessibilityRole="button"
              accessibilityLabel={`Убрать одно выполнение: ${habit.title}`}
              accessibilityState={{ disabled: disabled || count === 0 }}
              disabled={disabled || count === 0}
              style={styles.check}
              onPress={() => changeCount(-1)}
            >
              <View
                style={[
                  styles.stepSurface,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    opacity: disabled || count === 0 ? 0.4 : 1,
                  },
                ]}
              >
                <Text
                  style={{
                    color: colors.accentText,
                    fontSize: 20,
                    lineHeight: 24,
                  }}
                >
                  −
                </Text>
              </View>
            </Pressable>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={`Выполнений за день: ${count}`}
              style={[styles.count, { color: colors.text }]}
            >
              {count}
            </Text>
            <Pressable
              {...dragActivation}
              accessibilityRole="button"
              accessibilityLabel={`Добавить выполнение: ${habit.title}`}
              accessibilityState={{ disabled }}
              disabled={disabled}
              style={styles.check}
              onPress={() => changeCount(1)}
            >
              <View
                style={[
                  styles.stepSurface,
                  {
                    backgroundColor: colors.accentSurface,
                    borderColor: colors.accentSurface,
                    opacity: disabled ? 0.45 : 1,
                  },
                ]}
              >
                <AppIcon name="add" size={20} color={colors.accentText} />
              </View>
            </Pressable>
          </View>
        )}
      </View>
    </SwipeToDelete>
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
  leadingSpace: { width: 48, minHeight: 48, flexShrink: 0 },
  check: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  stepSurface: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  counter: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    flexShrink: 0,
  },
  count: {
    fontSize: 14,
    fontWeight: "600",
    minWidth: 20,
    maxWidth: 52,
    textAlign: "center",
  },
  details: { flex: 1, minWidth: 0, minHeight: 48, padding: 8, gap: 4 },
  streak: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 20 },
  streakText: { fontSize: 14, lineHeight: 20, includeFontPadding: false },
});
