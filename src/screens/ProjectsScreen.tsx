import { useMemo } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { useDragActivation } from "../components/DragActivation";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { OrbitEmptyState } from "../components/OrbitEmptyState";
import {
  ReorderableCollection,
  reorderAccessibility,
  type ReorderControls,
} from "../components/ReorderableCollection";
import { LoadState, Screen, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import type { Project } from "../projects/model";
import { useProjects } from "../projects/ProjectsProvider";
import { useTasks } from "../tasks/TasksProvider";
import { useTheme } from "../theme/ThemeProvider";

function ProjectRow({
  project,
  count,
  controls,
  onOpen,
  onEdit,
}: {
  project: Project;
  count: number;
  controls: ReorderControls;
  onOpen: () => void;
  onEdit: () => void;
}) {
  const { colors } = useTheme();
  const drag = useDragActivation();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderBottomWidth: controls.isLast ? 0 : 1,
        borderColor: colors.border,
        borderTopLeftRadius: controls.isFirst ? 12 : 0,
        borderTopRightRadius: controls.isFirst ? 12 : 0,
        borderBottomLeftRadius: controls.isLast ? 12 : 0,
        borderBottomRightRadius: controls.isLast ? 12 : 0,
      }}
    >
      <Pressable
        {...drag}
        {...reorderAccessibility(controls)}
        disabled={controls.disabled}
        accessibilityRole="button"
        accessibilityLabel={`${project.title}. Невыполненных задач: ${count}. Открыть проект`}
        onPress={onOpen}
        style={{
          flex: 1,
          flexDirection: "row",
          minHeight: 60,
          gap: 12,
          padding: 12,
          alignItems: "center",
          minWidth: 0,
        }}
      >
        <AppIcon name="projects" color={project.color} size={22} />
        <Text
          numberOfLines={1}
          style={[ui.body, { flex: 1, color: colors.text }]}
        >
          {project.title}
        </Text>
        <Text style={[ui.caption, { color: colors.secondary }]}>{count}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Изменить проект: ${project.title}`}
        disabled={controls.disabled}
        onPress={onEdit}
        style={{
          minWidth: 48,
          minHeight: 48,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AppIcon name="settings" size={19} color={colors.secondary} />
      </Pressable>
    </View>
  );
}
export function ProjectsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { colors } = useTheme();
  const projects = useProjects();
  const tasks = useTasks();
  const counts = useMemo(() => {
    const result = new Map<number, number>();
    for (const task of tasks.tasks)
      if (!task.completedAt && task.projectId != null)
        result.set(task.projectId, (result.get(task.projectId) ?? 0) + 1);
    return result;
  }, [tasks.tasks]);
  const loading = projects.loading || tasks.loading;
  const error = projects.error || tasks.error;
  const disabled = projects.busy || tasks.busy || loading || !!error;
  return (
    <Screen top={false}>
      <ReorderableCollection
        items={loading || error ? [] : projects.projects}
        busy={disabled}
        onReorder={projects.reorder}
        onRefresh={async () => {
          await Promise.all([projects.reload(), tasks.reload()]);
        }}
        header={
          <View style={ui.stack}>
            <Text
              accessibilityRole="header"
              style={[ui.sectionTitle, { color: colors.text }]}
            >
              Проекты
            </Text>
            <LoadState
              loading={loading}
              error={error}
              retry={() => {
                void projects.reload();
                void tasks.reload();
              }}
            />
          </View>
        }
        empty={
          !loading && !error ? (
            <OrbitEmptyState
              title="Проектов пока нет"
              description="Объедини связанные задачи в проект."
              label="Создать проект"
              disabled={disabled}
              onPress={() => navigation.navigate("ProjectForm")}
            />
          ) : (
            <View />
          )
        }
        renderRow={(project, controls) => (
          <ProjectRow
            project={project}
            count={counts.get(project.id) ?? 0}
            controls={controls}
            onOpen={() =>
              navigation.navigate("ProjectDetail", { projectId: project.id })
            }
            onEdit={() =>
              navigation.navigate("ProjectForm", { projectId: project.id })
            }
          />
        )}
      />
      <FloatingAddButton
        label="Создать проект"
        disabled={disabled}
        onPress={() => navigation.navigate("ProjectForm")}
      />
    </Screen>
  );
}
