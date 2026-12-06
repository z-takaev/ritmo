import { FloatingAddButton } from "../components/FloatingAddButton";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";

import { Button, EmptyState, LoadState, Screen, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { filterTasks, taskFilters, type TaskFilter } from "../tasks/model";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";

export function AllTasksScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const [filter, setFilter] = useState<TaskFilter>("all");
  const { tasks, loading, error, busy, reload } = useTasks();
  const today = useToday();
  const filtered = useMemo(
    () => filterTasks(tasks, filter, today),
    [tasks, filter, today],
  );
  return (
    <Screen top={false}>
      <TaskList
        key={filter}
        tasks={loading || error ? [] : filtered}
        today={today}
        header={
          <View style={ui.stack}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={ui.row}
            >
              {taskFilters.map((item) => (
                <Button
                  key={item.value}
                  label={item.label}
                  selected={item.value === filter}
                  onPress={() => setFilter(item.value)}
                />
              ))}
            </ScrollView>
            <LoadState
              loading={loading}
              error={error}
              retry={() => void reload()}
            />
          </View>
        }
        empty={
          !loading && !error ? (
            <EmptyState
              title="Задач пока нет"
              description="Для выбранного фильтра ничего не найдено. Создайте задачу или выберите другой фильтр."
            />
          ) : (
            <View />
          )
        }
        onEdit={(id) => navigation.navigate("TaskForm", { taskId: id })}
      />
      <FloatingAddButton
        label="Создать задачу"
        disabled={busy || loading || !!error}
        onPress={() => navigation.navigate("TaskForm")}
      />
    </Screen>
  );
}
