import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Text } from "react-native";
import { BottomSheet } from "../components/BottomSheet";
import { ui } from "../components/ui";
import { MatrixOptions } from "../matrix/MatrixOptions";
import type { MatrixGroup } from "../matrix/model";
import type { RootStackParams } from "../navigation/types";
import { useTasks } from "../tasks/TasksProvider";
import { useTheme } from "../theme/ThemeProvider";

export function MatrixMoveScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "MatrixMove">) {
  const { tasks, moveToMatrix, busy } = useTasks();
  const { colors } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const task = tasks.find((item) => item.id === route.params.taskId);
  const move = async (group: MatrixGroup) => {
    if (!task || busy) return;
    try {
      await moveToMatrix(task.id, group);
      navigation.goBack();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось переместить задачу.",
      );
    }
  };
  return (
    <BottomSheet
      icon="matrix"
      title="Переместить задачу"
      disabled={busy}
      onClose={() => navigation.goBack()}
    >
      <Text style={[ui.body, { color: colors.text }]}>
        {task?.title ?? "Задача недоступна"}
      </Text>
      {task && (
        <MatrixOptions
          value={task.matrixQuadrant ?? null}
          disabled={busy}
          onChange={(group) => void move(group)}
        />
      )}
      {error && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {error}
        </Text>
      )}
    </BottomSheet>
  );
}
