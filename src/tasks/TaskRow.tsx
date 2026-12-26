import { useContext, useState, useMemo } from "react";
import { GesturePreview, GesturePointer, TouchHint } from "../help/TouchHint";
import { useProjects } from "../projects/ProjectsProvider";
import { ProjectBadge } from "../projects/ProjectBadge";
import { useDragActivation } from "../components/DragActivation";
import { SwipeToDelete } from "../components/SwipeToDelete";
import { AppIcon } from "../components/AppIcon";
import { CompletionMark } from "../components/CompletionMark";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { ListRow } from "../components/controls";
import { ui } from "../components/ui";
import { reorderAccessibility } from "../components/ReorderableCollection";
import { useTheme } from "../theme/ThemeProvider";
import { spacing } from "../theme/tokens";
import { formatDate } from "./dates";
import { difficultyLabels, type Task } from "./model";
import { useTaskActions } from "./taskActions";
import { useTasks } from "./TasksProvider";
import { DifficultyBadge } from "./DifficultyBadge";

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
}) {
  const { colors } = useTheme();
  const preview = useContext(GesturePreview);
  const { projects } = useProjects();
  const project = projects.find((item) => item.id === task.projectId);
  const dragActivation = useDragActivation();
  const [expanded, setExpanded] = useState(false);
  const { busy, setCompleted, checkItem } = useTasks();
  const disabled = busy || interactionDisabled;
  const actions = useTaskActions(task, today);
  const reorder = reorderAccessibility({
    canMoveUp,
    canMoveDown,
    onMove,
    disabled,
  });
  const completed = task.completedAt !== null;
  const checklistCount = task.checklist?.length
    ? `${task.checklist.filter((item) => item.completed).length}/${task.checklist.length}`
    : null;
  const hasMetadata = !!(
    showDate ||
    (showProject && project) ||
    task.reminderTime
  );
  const overdue =
    !completed && task.scheduledDate !== null && task.scheduledDate < today;
  const scheduledDateLabel = useMemo(
    () =>
      task.scheduledDate
        ? formatDate(task.scheduledDate, { day: "numeric", month: "short" })
        : null,
    [task.scheduledDate],
  );
  const row = (
    <SwipeToDelete
      joined
      isFirst={isFirst}
      isLast={isLast}
      label={task.title}
      disabled={busy || interactionDisabled}
      {...actions}
    >
      {!isFirst && (
        <View
          style={{
            position: "absolute",
            left: 48,
            right: 0,
            top: 0,

            height: StyleSheet.hairlineWidth,
            backgroundColor: colors.border,
          }}
        />
      )}
      <View>
        <ListRow style={[styles.row, hasMetadata && { minHeight: 66 }]}>
          <Pressable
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
            <CompletionMark checked={completed} />
            <TouchHint target={`task:${task.id}`} />
          </Pressable>
          <Pressable
            {...dragActivation}
            accessibilityRole="button"
            accessibilityLabel={`Редактировать задачу: ${task.title}. ${task.seriesId ? "Повторяется. " : ""}Сложность: ${difficultyLabels[task.difficulty]}${task.reminderTime ? `. Напоминание в ${task.reminderTime}` : ""}${project ? `. Проект: ${project.title}` : ""}${checklistCount ? `. Чек-лист: ${checklistCount}` : ""}`}
            disabled={disabled}
            accessibilityHint={reorder.accessibilityHint}
            accessibilityActions={[
              { name: "reschedule", label: "Перенести на другую дату" },
              { name: "delete", label: "Удалить задачу" },
              ...(reorder.accessibilityActions ?? []),
            ]}
            onAccessibilityAction={(event) => {
              if (disabled) return;
              if (event.nativeEvent.actionName === "reschedule")
                actions.onReschedule();
              else if (event.nativeEvent.actionName === "delete")
                actions.onDelete();
              else reorder.onAccessibilityAction?.(event);
            }}
            onPress={onEdit}
            style={({ pressed }) => [
              styles.details,
              task.seriesId != null && !checklistCount && { marginRight: 10 },
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <TouchHint target={`editTask:${task.id}`} />
            <View style={styles.copy}>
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
              {hasMetadata && (
                <View style={styles.metadata}>
                  {showProject && project && (
                    <ProjectBadge
                      compact
                      title={project.title}
                      color={project.color}
                    />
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
                    <View style={styles.detailItem}>
                      <AppIcon
                        name="clock"
                        size={14}
                        color={colors.secondary}
                      />
                      <Text
                        style={[
                          styles.metadataText,
                          { color: colors.secondary },
                        ]}
                      >
                        {task.reminderTime}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
            {task.seriesId != null && (
              <AppIcon name="repeat" size={15} color={colors.secondary} />
            )}
          </Pressable>
          {checklistCount && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Чек-лист: ${checklistCount}`}
              accessibilityState={{ expanded }}
              style={[
                styles.checkbox,
                { flexDirection: "row", gap: 3, marginHorizontal: 6 },
              ]}
              disabled={disabled}
              onPress={() => setExpanded((value) => !value)}
            >
              <AppIcon name="checklist" size={15} color={colors.accentText} />
              <Text style={[ui.caption, { color: colors.accentText }]}>
                {checklistCount}
              </Text>
              <AppIcon
                name={expanded ? "collapse" : "expand"}
                size={13}
                color={colors.accentText}
              />
            </Pressable>
          )}
          <DifficultyBadge difficulty={task.difficulty} showLabel={false} />
        </ListRow>
        {expanded &&
          task.checklist?.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.completed, disabled }}
              accessibilityLabel={item.title}
              style={{
                minHeight: 48,
                marginLeft: 48,
                marginRight: 16,
                gap: 12,
                alignItems: "center",
                flexDirection: "row",
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
              }}
              disabled={disabled}
              onPress={() =>
                void checkItem(task.id, item.id, !item.completed).catch(() =>
                  Alert.alert(
                    "Не удалось сохранить пункт",
                    "Повторите попытку.",
                  ),
                )
              }
            >
              <CompletionMark checked={item.completed} />
              <Text
                style={[
                  ui.body,
                  {
                    flex: 1,
                    color: item.completed ? colors.secondary : colors.text,
                    textDecorationLine: item.completed
                      ? "line-through"
                      : "none",
                  },
                ]}
              >
                {item.title}
              </Text>
            </Pressable>
          ))}
      </View>
    </SwipeToDelete>
  );
  if (preview?.drag === undefined || preview.matrix) return row;
  const moving = task.id === 2;
  return (
    <View
      style={{
        zIndex: moving ? 1 : 0,
        transform: [{ translateY: preview.drag * (moving ? -52 : 52) }],
      }}
    >
      {row}
      {moving && <GesturePointer />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    paddingVertical: 0,
    paddingLeft: 0,
    paddingRight: spacing.md,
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
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  copy: { flex: 1, minWidth: 0, gap: 5, paddingVertical: 11 },
  title: {
    lineHeight: 21,
    letterSpacing: -0.15,
    minWidth: 0,
    fontWeight: "500",
  },
  metadata: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 10,
    rowGap: 4,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metadataText: { fontSize: 13, lineHeight: 17, includeFontPadding: false },
});
