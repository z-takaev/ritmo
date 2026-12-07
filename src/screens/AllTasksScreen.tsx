import { ProjectPicker } from "../projects/ProjectPicker";
import { tasksByProject, type ProjectFilter } from "../projects/model";
import { useProjects } from "../projects/ProjectsProvider";
import { OrbitEmptyState } from "../components/OrbitEmptyState";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";

import { Button, LoadState, Screen, ui } from "../components/ui";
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
  const projects = useProjects();
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>("all");
  const selectedProject =
    typeof projectFilter === "number" &&
    !projects.projects.some((item) => item.id === projectFilter)
      ? "all"
      : projectFilter;
  const initialProject = selectedProject === "all" ? null : selectedProject;
  const filtered = useMemo(
    () => filterTasks(tasksByProject(tasks, selectedProject), filter, today),
    [tasks, filter, today, selectedProject],
  );
  return (
    <Screen top={false}>
      <TaskList
        key={filter}
        tasks={loading || error ? [] : filtered}
        today={today}
        header={
          <View style={ui.stack}>
            <ProjectPicker
              value={selectedProject}
              onChange={setProjectFilter}
              allowAll
            />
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
            <OrbitEmptyState
              title="Задач пока нет"
              description="Добавь задачу или выбери другой фильтр."
              label="Создать задачу"
              disabled={busy || loading || !!error}
              onPress={() =>
                navigation.navigate("TaskForm", { projectId: initialProject })
              }
            />
          ) : (
            <View />
          )
        }
        onEdit={(id) => navigation.navigate("TaskForm", { taskId: id })}
      />
      <FloatingAddButton
        onVoicePress={() =>
          navigation.navigate("TaskForm", {
            startDictation: true,
            projectId: initialProject,
          })
        }
        label="Создать задачу"
        disabled={busy || loading || !!error}
        onPress={() =>
          navigation.navigate("TaskForm", { projectId: initialProject })
        }
      />
    </Screen>
  );
}
