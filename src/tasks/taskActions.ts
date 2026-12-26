import { Alert } from "react-native";
import { usePickers } from "../components/PickerProvider";
import type { Task } from "./model";
import { useTasks } from "./TasksProvider";

export function chooseScope(
  task: Task | undefined,
  deleting: boolean,
  apply: (following: boolean) => void,
  changedRule = false,
) {
  if (!task?.seriesId || task.completedAt) return apply(false);
  if (changedRule) {
    Alert.alert(
      "Изменить расписание?",
      "Изменения затронут эту задачу и следующие повторы. Выполненные задачи сохранятся.",
      [
        { text: "Отмена", style: "cancel" },
        { text: "Изменить", onPress: () => apply(true) },
      ],
    );
    return;
  }
  Alert.alert(
    deleting ? "Удалить задачу?" : "Сохранить изменения?",
    "Выполненные повторы сохранятся.",
    [
      { text: "Отмена", style: "cancel" },
      { text: "Только эту", onPress: () => apply(false) },
      { text: "Эту и последующие", onPress: () => apply(true) },
    ],
    { cancelable: true },
  );
}

export function useTaskActions(task: Task, today: string) {
  const { chooseDate } = usePickers();
  const { update, remove } = useTasks();
  return {
    onReschedule: () =>
      chooseDate(
        task.scheduledDate ?? today,
        (scheduledDate) => {
          if (scheduledDate === task.scheduledDate) return;
          void update(task.id, { ...task, scheduledDate }).catch((error) =>
            Alert.alert("Не удалось перенести", error.message),
          );
        },
        "Перенести задачу",
      ),
    onDelete: () =>
      chooseScope(task, true, (following) => {
        void remove(task.id, following).catch((error) =>
          Alert.alert("Не удалось удалить", error.message),
        );
      }),
  };
}
