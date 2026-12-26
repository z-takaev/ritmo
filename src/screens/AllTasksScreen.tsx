import { TaskLoadState } from "../tasks/TaskLoadState";
import { ProjectPicker } from "../projects/ProjectPicker";
import { tasksByProject, type ProjectFilter } from "../projects/model";
import { useProjects } from "../projects/ProjectsProvider";
import { EmptyList } from "../components/EmptyList";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useDeferredValue, useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "../components/AppIcon";
import { filterTaskSearch } from "../search/model";

import { ChoiceGroup } from "../components/controls";
import { Screen, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import {
  filterTasks,
  sortTasksByDate,
  taskFilters,
  type TaskFilter,
} from "../tasks/model";
import { emptyTaskList } from "../tasks/emptyState";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";

export function AllTasksScreen() {
  return <AllTasksContent />;
}
export function AllTasksContent({
  preview,
}: {
  preview?: { project: ProjectFilter; expanded: boolean; filter?: TaskFilter };
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const [query, setQuery] = useState("");
  const [selectedFilter, setFilter] = useState<TaskFilter>("all");
  const filter = preview?.filter ?? selectedFilter;
  const { tasks, loading, error, busy } = useTasks();
  const today = useToday();
  const projects = useProjects();
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>("all");
  const selectedProject =
    preview?.project ??
    (typeof projectFilter === "number" &&
    !projects.projects.some((item) => item.id === projectFilter)
      ? "all"
      : projectFilter);
  const initialProject = selectedProject === "all" ? null : selectedProject;
  const add = (startDictation = false) =>
    navigation.navigate("TaskForm", {
      initialDate: null,
      projectId: initialProject,
      startDictation,
    });
  const projectTasks = useMemo(
    () => tasksByProject(tasks, selectedProject),
    [tasks, selectedProject],
  );
  const filtered = useMemo(
    () => sortTasksByDate(filterTasks(projectTasks, filter, today)),
    [projectTasks, filter, today],
  );
  const searchQuery = useDeferredValue(query.trim());
  const searching = projectTasks.length > 0 && !!searchQuery;
  const results = useMemo(
    () => filterTaskSearch(filtered, searchQuery),
    [filtered, searchQuery],
  );
  return (
    <Screen top={false}>
      <TaskList
        key={filter}
        reorderable={false}
        tasks={loading || error ? [] : results}
        today={today}
        header={
          <View style={ui.stack}>
            <ProjectPicker
              value={selectedProject}
              previewExpanded={preview?.expanded}
              onChange={setProjectFilter}
              trailing={<TaskSearch query={query} onChange={setQuery} />}
              allowAll
            />
            <ChoiceGroup
              scrollable
              label="Фильтр задач"
              options={
                preview
                  ? taskFilters.map((option) => ({
                      ...option,
                      touchHint:
                        option.value === "all"
                          ? "allTasks"
                          : option.value === "upcoming"
                            ? "upcomingTasks"
                            : undefined,
                    }))
                  : taskFilters
              }
              value={filter}
              onChange={setFilter}
            />
            <TaskLoadState />
          </View>
        }
        empty={
          !loading && !error ? (
            <EmptyList
              taskList={!searching}
              icon={searching ? "search" : "tasks"}
              {...emptyTaskList(
                selectedProject,
                filter,
                projectTasks.length,
                searchQuery,
              )}
              label={searching ? undefined : "Добавить задачу"}
              disabled={busy}
              onPress={() => add()}
            />
          ) : (
            <View />
          )
        }
        onEdit={(id) => navigation.navigate("TaskForm", { taskId: id })}
      />
      <FloatingAddButton
        onVoicePress={() => add(true)}
        label="Добавить задачу"
        disabled={busy || loading || !!error}
        onPress={() => add()}
      />
    </Screen>
  );
}

function TaskSearch({
  query,
  onChange,
}: {
  query: string;
  onChange: (query: string) => void;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: 0,
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: focused ? colors.accentText : "transparent",
      }}
    >
      <TextInput
        accessibilityLabel="Поиск задач"
        placeholder="Поиск"
        placeholderTextColor={colors.secondary}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        value={query}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          color: colors.text,
          fontSize: 15,
          flex: 1,
          minWidth: 0,
          minHeight: 48,
          paddingLeft: query ? 12 : 38,
          paddingRight: 4,
        }}
      />
      {query ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Очистить поиск"
          onPress={() => onChange("")}
          style={({ pressed }) => ({
            width: 48,
            alignSelf: "stretch",
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <AppIcon name="close" size={18} color={colors.secondary} />
        </Pressable>
      ) : (
        <View pointerEvents="none" style={{ position: "absolute", left: 12 }}>
          <AppIcon name="search" size={18} color={colors.secondary} />
        </View>
      )}
    </View>
  );
}
