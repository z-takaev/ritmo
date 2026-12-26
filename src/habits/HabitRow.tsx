import { TouchHint } from "../help/TouchHint";
import { useDragActivation } from "../components/DragActivation";
import { useMemo } from "react";
import { randomUUID } from "expo-crypto";
import { SwipeToDelete } from "../components/SwipeToDelete";
import { difficultyLabels } from "../tasks/model";
import { AppIcon } from "../components/AppIcon";
import { CompletionMark } from "../components/CompletionMark";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { reorderAccessibility } from "../components/ReorderableCollection";
import { ListRow } from "../components/controls";
import { ui } from "../components/ui";
import { DifficultyBadge } from "../tasks/DifficultyBadge";
import { useTheme } from "../theme/ThemeProvider";
import { useHabits } from "./HabitsProvider";
import {
  completionCount,
  habitStats,
  isCompleted,
  isScheduled,
  pauseAt,
  type Habit,
} from "./model";

export function HabitRow({
  habit,
  date,
  today,
  onOpen,
  onEdit,
  interactionDisabled = false,
  isFirst = true,
  isLast = true,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  habit: Habit;
  date: string;
  today: string;
  onOpen?: () => void;
  onEdit: () => void;
  interactionDisabled?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMove?: (direction: -1 | 1) => void;
}) {
  const { colors } = useTheme();
  const dragActivation = useDragActivation();
  const { busy, remove } = useHabits();
  const disabled = busy || interactionDisabled;
  const reorder = reorderAccessibility({
    canMoveUp,
    canMoveDown,
    onMove,
    disabled,
  });
  const onDelete = () =>
    void remove(habit.id).catch(() =>
      Alert.alert("Ошибка", "Не удалось удалить. Повторите попытку."),
    );
  const streak = useMemo(
    () => habitStats(habit, today).current,
    [habit, today],
  );
  return (
    <SwipeToDelete
      joined
      isFirst={isFirst}
      isLast={isLast}
      label={habit.title}
      disabled={disabled}
      onEdit={onEdit}
      onDelete={onDelete}
    >
      {!isFirst && (
        <View
          style={{
            height: StyleSheet.hairlineWidth,
            backgroundColor: colors.border,
            marginLeft: 36,
            marginRight: 12,
          }}
        />
      )}
      <ListRow
        style={[
          styles.row,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Pressable
          {...dragActivation}
          accessibilityRole={onOpen ? "button" : undefined}
          accessibilityLabel={`${onOpen ? "Открыть привычку: " : ""}${habit.title}. Сложность: ${difficultyLabels[habit.difficulty]}. Серия: ${streak} дней`}
          disabled={!onOpen || disabled}
          accessibilityHint={reorder.accessibilityHint}
          accessibilityActions={[
            { name: "edit", label: "Изменить привычку" },
            { name: "delete", label: "Удалить привычку" },
            ...(reorder.accessibilityActions ?? []),
          ]}
          onAccessibilityAction={(event) => {
            if (disabled) return;
            if (event.nativeEvent.actionName === "edit") onEdit();
            else if (event.nativeEvent.actionName === "delete") onDelete();
            else reorder.onAccessibilityAction?.(event);
          }}
          onPress={onOpen}
          style={styles.details}
        >
          <TouchHint target="openHabit" />
          <View style={styles.titleRow}>
            <DifficultyBadge difficulty={habit.difficulty} showLabel={false} />
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={[
                ui.body,
                {
                  flex: 1,
                  minWidth: 0,
                  lineHeight: 21,
                  color: colors.text,
                  fontWeight: "500",
                },
              ]}
            >
              {habit.title}
            </Text>
            {streak > 0 && (
              <Text
                numberOfLines={1}
                accessibilityLabel={`Серия: ${streak} дней`}
                style={[
                  ui.caption,
                  styles.streak,
                  {
                    color: colors.secondary,
                    backgroundColor: colors.background,
                  },
                ]}
              >
                ×{streak}
              </Text>
            )}
          </View>
        </Pressable>

        {pauseAt(habit, date) ? (
          <Text style={[ui.caption, { color: colors.secondary }]}>
            На паузе
          </Text>
        ) : (
          <HabitCompletionControl
            habit={habit}
            date={date}
            today={today}
            interactionDisabled={interactionDisabled}
          />
        )}
      </ListRow>
    </SwipeToDelete>
  );
}
export function HabitCompletionControl({
  habit,
  date,
  today,
  interactionDisabled = false,
}: {
  habit: Habit;
  date: string;
  today: string;
  interactionDisabled?: boolean;
}) {
  const { colors } = useTheme();
  const dragActivation = useDragActivation();
  const { busy, setCompleted, setCount } = useHabits();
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
  return (
    <>
      {!habit.repeatable && (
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
          <CompletionMark checked={done} disabled={disabled} />
          <TouchHint target="habit" />
        </Pressable>
      )}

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
                  backgroundColor: colors.accentSurface,
                  borderColor: colors.accentSurface,
                  opacity: disabled || count === 0 ? 0.4 : 1,
                },
              ]}
            >
              <TouchHint target="minus" />
              <AppIcon name="minus" size={20} color={colors.accentText} />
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
              <TouchHint target="plus" />
              <AppIcon name="add" size={20} color={colors.accentText} />
            </View>
          </Pressable>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingLeft: 12,
    paddingRight: 4,
  },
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
  details: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    justifyContent: "center",
    paddingVertical: 8,
    paddingRight: 4,
    gap: 4,
  },
  streak: {
    flexShrink: 0,
    fontVariant: ["tabular-nums"],
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 12,
    lineHeight: 18,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
});
