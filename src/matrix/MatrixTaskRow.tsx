import { memo, useMemo } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { TouchHint } from "../help/TouchHint";
import { CompletionMark } from "../components/CompletionMark";
import { SwipeToDelete } from "../components/SwipeToDelete";
import { difficultyLabels, type Task } from "../tasks/model";
import { formatDate } from "../tasks/dates";
import { useTaskActions } from "../tasks/taskActions";
import { useTasks } from "../tasks/TasksProvider";
import { useTheme } from "../theme/ThemeProvider";

export type MatrixDragPoint = { absoluteX: number; absoluteY: number };
export type MatrixDragHandlers = {
  start: (task: Task, point: MatrixDragPoint) => void;
  update: (point: MatrixDragPoint) => void;
  end: (point: MatrixDragPoint) => void;
  cancel: () => void;
};

export const MatrixTaskRow = memo(function MatrixTaskRow({
  task,
  today,
  disabled,
  dragging,
  handlers,
  onEdit,
  onMove,
}: {
  task: Task;
  today: string;
  disabled: boolean;
  dragging: boolean;
  handlers: MatrixDragHandlers;
  onEdit: () => void;
  onMove: () => void;
}) {
  const { colors } = useTheme();
  const { setCompleted } = useTasks();
  const actions = useTaskActions(task, today);
  const completed = !!task.completedAt;
  const overdue =
    !completed && task.scheduledDate !== null && task.scheduledDate < today;
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled && !task.completedAt)
        .activateAfterLongPress(350)
        .maxPointers(1)
        .runOnJS(true)
        .onStart((event) => handlers.start(task, event))
        .onUpdate((event) => handlers.update(event))
        .onEnd((event) => handlers.end(event))
        .onFinalize((_event, success) => {
          if (!success) handlers.cancel();
        }),
    [disabled, task, handlers],
  );
  return (
    <GestureDetector gesture={gesture}>
      <View style={{ opacity: dragging ? 0.35 : 1 }}>
        <SwipeToDelete
          label={task.title}
          disabled={disabled || dragging}
          {...actions}
        >
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: completed,
                disabled: disabled || dragging,
              }}
              accessibilityLabel={`${completed ? "Отменить выполнение" : "Завершить"}: ${task.title}`}
              disabled={disabled || dragging}
              style={styles.checkbox}
              onPress={() =>
                void setCompleted(task.id, !completed).catch(() =>
                  Alert.alert("Не удалось сохранить", "Повторите попытку."),
                )
              }
            >
              <CompletionMark checked={completed} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={disabled || dragging}
              accessibilityLabel={`Редактировать задачу: ${task.title}. Сложность: ${difficultyLabels[task.difficulty]}${task.scheduledDate ? `. ${formatDate(task.scheduledDate)}` : ". Без даты"}`}
              accessibilityHint="Удерживайте для переноса. Переместить также можно в форме задачи."
              accessibilityActions={[
                { name: "reschedule", label: "Перенести на другую дату" },
                { name: "delete", label: "Удалить задачу" },
                { name: "move", label: "Переместить задачу" },
              ]}
              onAccessibilityAction={(event) => {
                if (disabled || dragging) return;
                if (event.nativeEvent.actionName === "reschedule")
                  actions.onReschedule();
                if (event.nativeEvent.actionName === "delete")
                  actions.onDelete();
                if (event.nativeEvent.actionName === "move") onMove();
              }}
              onPress={onEdit}
              style={styles.details}
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[
                  styles.title,
                  {
                    color: completed ? colors.secondary : colors.text,
                    textDecorationLine: completed ? "line-through" : "none",
                  },
                ]}
              >
                {task.title}
              </Text>
              <TouchHint target={`editTask:${task.id}`} />
              {task.scheduledDate && (
                <Text
                  style={[
                    styles.date,
                    { color: overdue ? colors.danger : colors.secondary },
                  ]}
                >
                  {formatDate(task.scheduledDate, {
                    day: "numeric",
                    month: "short",
                  })}
                </Text>
              )}
            </Pressable>
          </View>
        </SwipeToDelete>
      </View>
    </GestureDetector>
  );
});
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkbox: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  details: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingVertical: 8,
    paddingRight: 8,
    gap: 3,
    justifyContent: "center",
  },
  title: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    includeFontPadding: false,
  },
  date: { fontSize: 12, lineHeight: 17, includeFontPadding: false },
});
