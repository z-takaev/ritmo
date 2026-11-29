import { AppIcon } from "../components/AppIcon";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { ui } from "../components/ui";
import { DragHandle } from "../components/DragHandle";
import { useTheme } from "../theme/ThemeProvider";
import { spacing } from "../theme/tokens";
import { formatDate } from "./dates";
import { difficultyLabels, type Task } from "./model";
import { useTasks } from "./TasksProvider";
import { DifficultyBadge } from "./DifficultyBadge";

export function TaskRow({
  task,
  today,
  onEdit,
  drag,
  interactionDisabled = false,
  onMove,
  canMoveUp = false,
  canMoveDown = false,
}: {
  task: Task;
  today: string;
  onEdit: () => void;
  drag?: () => void;
  interactionDisabled?: boolean;
  onMove?: (direction: -1 | 1) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}) {
  const { colors } = useTheme();
  const { busy, setCompleted } = useTasks();
  const disabled = busy || interactionDisabled;
  const completed = task.completedAt !== null;
  const overdue =
    !completed && task.scheduledDate !== null && task.scheduledDate < today;
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed, disabled }}
        accessibilityLabel={`${completed ? "Отменить выполнение" : "Завершить"}: ${task.title}`}
        disabled={disabled}
        onPress={() => {
          void setCompleted(task.id, !completed).catch(() =>
            Alert.alert("Не удалось сохранить", "Повторите попытку."),
          );
        }}
        style={({ pressed }) => [
          styles.checkbox,
          { opacity: busy ? 0.5 : pressed ? 0.7 : 1 },
        ]}
      >
        <Ionicons
          name={completed ? "checkbox" : "square-outline"}
          size={23}
          color={completed ? colors.accent : colors.secondary}
          accessible={false}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Редактировать задачу: ${task.title}. Сложность: ${difficultyLabels[task.difficulty]}${task.reminderTime ? `. Напоминание в ${task.reminderTime}` : ""}`}
        disabled={disabled}
        onPress={onEdit}
        style={({ pressed }) => [
          styles.details,
          { opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Text
          style={[
            ui.body,
            styles.title,
            {
              color: completed ? colors.secondary : colors.text,
              textDecorationLine: completed ? "line-through" : "none",
            },
          ]}
        >
          {task.title}
        </Text>
        <View style={styles.metadata}>
          <Text
            style={[
              ui.caption,
              styles.metadataText,
              { color: overdue ? colors.danger : colors.secondary },
            ]}
          >
            {task.scheduledDate
              ? `${overdue ? "Просрочена · " : ""}${formatDate(task.scheduledDate, { day: "numeric", month: "short" })}`
              : "Без даты"}
          </Text>
          {task.reminderTime && (
            <View
              accessible
              accessibilityLabel={`Напоминание в ${task.reminderTime}`}
              style={styles.reminder}
            >
              <AppIcon name="bell" size={16} color={colors.secondary} />
              <Text style={[styles.metadataText, { color: colors.secondary }]}>
                {task.reminderTime}
              </Text>
            </View>
          )}
          <DifficultyBadge difficulty={task.difficulty} showLabel={false} />
        </View>
      </Pressable>
      {drag && (
        <DragHandle
          label={task.title}
          drag={drag}
          disabled={disabled}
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
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xs,
    paddingRight: spacing.sm,
    alignItems: "flex-start",
  },
  checkbox: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  details: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  title: { fontWeight: "500" },
  metadata: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    minHeight: 20,
  },
  reminder: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 20,
  },
  metadataText: { fontSize: 14, lineHeight: 20, includeFontPadding: false },
});
