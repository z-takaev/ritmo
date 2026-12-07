import { useMemo, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ScrollView, Text, View } from "react-native";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { OrbitEmptyState } from "../components/OrbitEmptyState";
import { Button, LoadState, Screen, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { ProjectBadge } from "../projects/ProjectBadge";
import { tasksByProject } from "../projects/model";
import { useProjects } from "../projects/ProjectsProvider";
import { filterTasks, taskFilters, type TaskFilter } from "../tasks/model";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function ProjectDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "ProjectDetail">) {
  const { colors } = useTheme();
  const projects = useProjects();
  const tasks = useTasks();
  const today = useToday();
  const project = projects.projects.find(
    (item) => item.id === route.params.projectId,
  );
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [showCompleted, setShowCompleted] = useState(false);
  const projectTasks = useMemo(
    () => tasksByProject(tasks.tasks, route.params.projectId),
    [tasks.tasks, route.params.projectId],
  );
  const filtered = useMemo(
    () => filterTasks(projectTasks, filter, today),
    [projectTasks, filter, today],
  );
  const active = filtered.filter((task) => !task.completedAt);
  const completed = filtered.filter((task) => task.completedAt);
  const onlyCompleted = filter === "completed";
  const visible = onlyCompleted
    ? completed
    : [...active, ...(showCompleted ? completed : [])];
  const loading = projects.loading || tasks.loading;
  const error = projects.error || tasks.error;
  const disabled =
    projects.busy || tasks.busy || loading || !!error || !project;
  const add = (voice = false) =>
    navigation.navigate("TaskForm", {
      projectId: route.params.projectId,
      startDictation: voice,
    });
  return (
    <Screen top={false}>
      <TaskList
        tasks={loading || error || !project ? [] : visible}
        today={today}
        showProject={false}
        groupByCompletion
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
                  <Button
                    label="Изменить"
                    disabled={disabled}
                    onPress={() =>
                      navigation.navigate("ProjectForm", {
                        projectId: project.id,
                      })
                    }
                  />
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={ui.row}
                >
                  {taskFilters.map((item) => (
                    <Button
                      key={item.value}
                      label={item.value === "all" ? "Все даты" : item.label}
                      selected={filter === item.value}
                      onPress={() => setFilter(item.value)}
                    />
                  ))}
                </ScrollView>
                {!onlyCompleted && completed.length > 0 && (
                  <Button
                    label={`${showCompleted ? "Скрыть выполненные" : "Показать выполненные"} · ${completed.length}`}
                    onPress={() => setShowCompleted(!showCompleted)}
                  />
                )}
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
            <OrbitEmptyState
              title={
                projectTasks.length
                  ? "Активных задач нет"
                  : "В проекте пока нет задач"
              }
              description="Добавь задачу или измени фильтр."
              label="Создать задачу"
              disabled={disabled}
              onPress={() => add()}
            />
          ) : (
            <View />
          )
        }
      />
      <FloatingAddButton
        label="Создать задачу в проекте"
        disabled={disabled}
        onPress={() => add()}
        onVoicePress={() => add(true)}
      />
    </Screen>
  );
}
