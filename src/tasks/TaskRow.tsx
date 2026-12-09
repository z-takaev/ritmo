import { useProjects } from "../projects/ProjectsProvider";
import { ProjectBadge } from "../projects/ProjectBadge";
import { useDragActivation } from "../components/DragActivation";
import { useMemo } from "react";
import { SwipeToDelete } from "../components/SwipeToDelete";
import { AppIcon } from "../components/AppIcon";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { ListRow } from "../components/controls";
import { ui } from "../components/ui";
import { reorderAccessibility } from "../components/ReorderableCollection";
import { useTheme } from "../theme/ThemeProvider";
import { spacing } from "../theme/tokens";
import { formatDate } from "./dates";
import { difficultyLabels, type Task } from "./model";
import { useTasks } from "./TasksProvider";
import { DifficultyBadge } from "./DifficultyBadge";
import { useTourAnchor } from "../onboarding/TourTarget";

export function TaskRow({
  task,
  showProject = true,
  showDate = true,
  today,
  onEdit,
  interactionDisabled = false,
  isFirst = true,
  isLast = true,
  onMove,
  canMoveUp = false,
  canMoveDown = false,
  tourTarget = false,
}: {
  task: Task;
  showProject?: boolean;
  showDate?: boolean;
  today: string;
  onEdit: () => void;
  interactionDisabled?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onMove?: (direction: -1 | 1) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  tourTarget?: boolean;
}) {
  const { colors } = useTheme();
  const tourRef = useTourAnchor(tourTarget ? "task-complete" : undefined);
  const { projects } = useProjects();
  const project = projects.find((item) => item.id === task.projectId);
  const dragActivation = useDragActivation();
  const { busy, setCompleted, remove } = useTasks();
  const disabled = busy || interactionDisabled;
  const completed = task.completedAt !== null;
  const overdue =
    !completed && task.scheduledDate !== null && task.scheduledDate < today;
  const scheduledDateLabel = useMemo(
    () =>
      task.scheduledDate
        ? formatDate(task.scheduledDate, { day: "numeric", month: "short" })
        : null,
    [task.scheduledDate],
  );
  return (
    <SwipeToDelete
      isFirst={isFirst}
      isLast={isLast}
      label={task.title}
      disabled={busy || interactionDisabled}
      onDelete={() =>
        void remove(task.id).catch(() =>
          Alert.alert("Ошибка", "Не удалось удалить. Повторите попытку."),
        )
      }
    >
      <ListRow style={styles.row}>
        <Pressable
          ref={tourRef}
          collapsable={false}
          testID={tourTarget ? "tour-target-task-complete" : undefined}
          {...dragActivation}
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
            name={completed ? "checkmark-circle" : "ellipse-outline"}
            size={23}
            color={completed ? colors.accent : colors.secondary}
            accessible={false}
          />
        </Pressable>
        <Pressable
          {...dragActivation}
          accessibilityRole="button"
          accessibilityLabel={`Редактировать задачу: ${task.title}. Сложность: ${difficultyLabels[task.difficulty]}${task.reminderTime ? `. Напоминание в ${task.reminderTime}` : ""}${project ? `. Проект: ${project.title}` : ""}`}
          disabled={disabled}
          {...reorderAccessibility({
            canMoveUp,
            canMoveDown,
            onMove,
            disabled: busy || interactionDisabled,
          })}
          onPress={onEdit}
          style={({ pressed }) => [
            styles.details,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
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
            <DifficultyBadge difficulty={task.difficulty} showLabel={false} />
          </View>
          {(showDate ||
            (showProject && project) ||
            !!task.checklist?.length ||
            task.reminderTime) && (
            <View style={styles.metadata}>
              {showProject && project && (
                <ProjectBadge title={project.title} color={project.color} />
              )}
              {!!task.checklist?.length && (
                <Text
                  style={[styles.metadataText, { color: colors.secondary }]}
                >
                  ✓ {task.checklist.filter((item) => item.completed).length}/
                  {task.checklist.length}
                </Text>
              )}
              {showDate && (
                <Text
                  style={[
                    ui.caption,
                    styles.metadataText,
                    { color: overdue ? colors.danger : colors.secondary },
                  ]}
                >
                  {task.scheduledDate
                    ? `${overdue ? "Просрочена · " : ""}${scheduledDateLabel}`
                    : "Без даты"}
                </Text>
              )}
              {task.reminderTime && (
                <View
                  accessible
                  accessibilityLabel={`Напоминание в ${task.reminderTime}`}
                  style={styles.reminder}
                >
                  <AppIcon name="bell" size={16} color={colors.secondary} />
                  <Text
                    style={[styles.metadataText, { color: colors.secondary }]}
                  >
                    {task.reminderTime}
                  </Text>
                </View>
              )}
            </View>
          )}
        </Pressable>
      </ListRow>
    </SwipeToDelete>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    paddingVertical: spacing.xs,
    paddingLeft: 0,
    paddingRight: spacing.sm,
    alignItems: "center",
  },
  checkbox: {
    alignSelf: "center",
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  details: {
    justifyContent: "center",
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, minWidth: 0, fontWeight: "500" },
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
