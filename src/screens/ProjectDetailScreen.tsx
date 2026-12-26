import { useMemo, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Text, View } from "react-native";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { EmptyList } from "../components/EmptyList";
import { IconButton, ChoiceGroup } from "../components/controls";
import { Button, LoadState, Screen, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { ProjectBadge } from "../projects/ProjectBadge";
import { tasksByProject } from "../projects/model";
import { useProjects } from "../projects/ProjectsProvider";
import { filterTasks, taskFilters, type TaskFilter } from "../tasks/model";
import { emptyTaskList } from "../tasks/emptyState";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function ProjectDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "ProjectDetail">) {
  return (
    <ProjectDetails
      navigation={navigation}
      projectId={route.params.projectId}
    />
  );
}

export function ProjectDetails({
  navigation,
  projectId,
}: {
  navigation: Pick<
    NativeStackScreenProps<RootStackParams, "ProjectDetail">["navigation"],
    "navigate" | "goBack"
  >;
  projectId: number;
}) {
  const { colors } = useTheme();
  const projects = useProjects();
  const tasks = useTasks();
  const today = useToday();
  const project = projects.projects.find((item) => item.id === projectId);
  const [filter, setFilter] = useState<TaskFilter>("all");

  const projectTasks = useMemo(
    () => tasksByProject(tasks.tasks, projectId),
    [tasks.tasks, projectId],
  );
  const filtered = useMemo(
    () => filterTasks(projectTasks, filter, today),
    [projectTasks, filter, today],
  );
  const loading = projects.loading || tasks.loading;
  const error = projects.error || tasks.error;
  const disabled =
    projects.busy || tasks.busy || loading || !!error || !project;
  const add = (voice = false) =>
    navigation.navigate("TaskForm", {
      projectId,
      startDictation: voice,
    });
  return (
    <Screen top={false} bottom>
      <TaskList
        tasks={loading || error || !project ? [] : filtered}
        today={today}
        showProject={false}
        collapseCompleted={filter !== "completed"}
        onEdit={(id) => navigation.navigate("TaskForm", { taskId: id })}
        header={
          <View style={ui.stack}>
            <LoadState
              loading={loading}
              error={error}
              retry={() => {
                void projects.reload();
                void tasks.reload();
              }}
            />
            {project ? (
              <>
                <View style={[ui.row, { justifyContent: "space-between" }]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <ProjectBadge title={project.title} color={project.color} />
                  </View>
                  <IconButton
                    icon="edit"
                    label="Изменить проект"
                    disabled={disabled}
                    onPress={() =>
                      navigation.navigate("ProjectForm", {
                        projectId: project.id,
                      })
                    }
                  />
                </View>
                <ChoiceGroup
                  scrollable
                  label="Фильтр задач"
                  options={taskFilters.map((item) => ({
                    ...item,
                    label: item.value === "all" ? "Все даты" : item.label,
                  }))}
                  value={filter}
                  onChange={setFilter}
                />
              </>
            ) : (
              !loading &&
              !error && (
                <>
                  <Text style={[ui.body, { color: colors.secondary }]}>
                    Проект удалён. Его задачи сохранены во «Всех задачах».
                  </Text>
                  <Button
                    label="К проектам"
                    onPress={() => navigation.goBack()}
                  />
                </>
              )
            )}
          </View>
        }
        empty={
          !loading && !error && project ? (
            <EmptyList
              taskList
              icon="projects"
              {...emptyTaskList(projectId, filter, projectTasks.length)}
              label="Добавить задачу"
              disabled={disabled}
              onPress={() => add()}
            />
          ) : (
            <View />
          )
        }
      />
      <FloatingAddButton
        aboveTabs={false}
        label="Добавить задачу в проекте"
        disabled={disabled}
        onPress={() => add()}
        onVoicePress={() => add(true)}
      />
    </Screen>
  );
}
