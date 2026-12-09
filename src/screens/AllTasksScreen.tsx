import { TourTarget } from "../onboarding/TourTarget";
import { useSectionTour } from "../onboarding/TourTarget";
import { ProjectPicker } from "../projects/ProjectPicker";
import { tasksByProject, type ProjectFilter } from "../projects/model";
import { useProjects } from "../projects/ProjectsProvider";
import { OrbitEmptyState } from "../components/OrbitEmptyState";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { ChoiceGroup } from "../components/controls";
import { LoadState, Screen, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import {
  filterTasks,
  sortTasksByDate,
  taskFilters,
  type TaskFilter,
} from "../tasks/model";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";

export function AllTasksScreen() {
  useSectionTour("AllTasks");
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
    () =>
      sortTasksByDate(
        filterTasks(tasksByProject(tasks, selectedProject), filter, today),
      ),
    [tasks, filter, today, selectedProject],
  );
  return (
    <Screen top={false}>
      <TaskList
        tourSection="AllTasks"
        key={filter}
        reorderable={false}
        tasks={loading || error ? [] : filtered}
        today={today}
        header={
          <TourTarget id="all-tasks-filters" style={ui.stack}>
            <ProjectPicker
              value={selectedProject}
              onChange={setProjectFilter}
              allowAll
            />
            <ChoiceGroup
              scrollable
              label="Фильтр задач"
              options={taskFilters}
              value={filter}
              onChange={setFilter}
            />
            <LoadState
              loading={loading}
              error={error}
              retry={() => void reload()}
            />
          </TourTarget>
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
