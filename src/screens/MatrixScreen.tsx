import { useContext } from "react";
import { GesturePreview, GesturePointer } from "../help/TouchHint";
import { compactSeries } from "../tasks/model";
import { TaskLoadState } from "../tasks/TaskLoadState";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useMemo, useState, type ComponentRef } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { Screen } from "../components/ui";
import { MatrixQuadrantView } from "../matrix/MatrixQuadrantView";
import {
  groupMatrixTasks,
  matrixQuadrants,
  type MatrixQuadrant,
} from "../matrix/model";
import { useMatrixDrag } from "../matrix/useMatrixDrag";
import type { RootStackParams } from "../navigation/types";
import { tasksByProject, type ProjectFilter } from "../projects/model";
import { ProjectPicker } from "../projects/ProjectPicker";
import { useProjects } from "../projects/ProjectsProvider";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function MatrixScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { tasks, busy, loading, error, moveToMatrix } = useTasks();
  const projects = useProjects();
  const today = useToday();
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>("all");
  const selectedProject =
    typeof projectFilter === "number" &&
    !projects.projects.some((item) => item.id === projectFilter)
      ? "all"
      : projectFilter;
  const groups = useMemo(
    () =>
      groupMatrixTasks(
        compactSeries(tasksByProject(tasks, selectedProject), today),
      ),
    [tasks, selectedProject, today],
  );
  const disabled =
    busy || loading || !!error || projects.loading || !!projects.error;
  const { drag, root, cells, origin, measureTargets, handlers, cancel } =
    useMatrixDrag(disabled, moveToMatrix);
  const cellRefs = useMemo(() => {
    const refs: Partial<
      Record<MatrixQuadrant, (view: ComponentRef<typeof View> | null) => void>
    > = {};
    for (const quadrant of matrixQuadrants)
      refs[quadrant.value] = (view) => {
        cells.current[quadrant.value] = view;
      };
    return refs;
  }, [cells]);
  const onCellLayout = useCallback(() => {
    void measureTargets();
  }, [measureTargets]);
  const create = (voice = false) =>
    navigation.navigate("TaskForm", {
      initialDate: null,
      matrixQuadrant: "review",
      projectId: selectedProject === "all" ? null : selectedProject,
      startDictation: voice,
    });
  const gesture = useContext(GesturePreview);
  const preview = gesture?.matrix ? gesture.drag : undefined;
  const frameWidth = origin.current.width || width;
  const cardWidth = Math.min((frameWidth - 36) / 2, 180);
  return (
    <Screen top={false}>
      <View
        ref={root}
        collapsable={false}
        style={styles.root}
        onLayout={onCellLayout}
      >
        <View style={styles.filter}>
          <ProjectPicker
            value={selectedProject}
            allowAll
            disabled={!!drag || busy}
            onChange={(value) => {
              cancel();
              setProjectFilter(value);
            }}
          />
        </View>
        <View style={{ paddingHorizontal: 12 }}>
          <TaskLoadState />
        </View>
        {!loading && !error && (
          <View style={styles.grid}>
            {[0, 1].map((row) => (
              <View key={row} style={styles.gridRow}>
                {matrixQuadrants.slice(row * 2, row * 2 + 2).map((quadrant) => (
                  <MatrixQuadrantView
                    key={quadrant.value}
                    quadrant={quadrant}
                    active={groups[quadrant.value].active}
                    disabled={disabled}
                    dragging={!!drag}
                    draggedId={
                      preview !== undefined ? tasks[0]?.id : drag?.task.id
                    }
                    hovered={
                      preview !== undefined
                        ? (preview > 0.5 ? "do" : "plan") === quadrant.value
                        : drag?.target === quadrant.value
                    }
                    handlers={handlers}
                    today={today}
                    cellRef={cellRefs[quadrant.value]!}
                    onLayout={onCellLayout}
                  />
                ))}
              </View>
            ))}
            {preview !== undefined && (
              <View
                style={[
                  styles.dragCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.accentText,
                    width: "42%",
                    left: `${54 - preview * 50}%`,
                    top: 62,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.dragTitle, { color: colors.text }]}
                >
                  {tasks[0]?.title}
                </Text>
                <GesturePointer />
              </View>
            )}
          </View>
        )}
        {drag && (
          <View
            pointerEvents="none"
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.dragCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.accentText,
                width: cardWidth,
                left: Math.max(
                  8,
                  Math.min(
                    drag.x - origin.current.x - cardWidth / 2,
                    frameWidth - cardWidth - 8,
                  ),
                ),
                top: Math.max(0, drag.y - origin.current.y - 48),
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.dragTitle, { color: colors.text }]}
            >
              {drag.task.title}
            </Text>
          </View>
        )}
        <FloatingAddButton
          label="Добавить задачу"
          disabled={disabled || !!drag}
          onPress={() => create()}
          onVoicePress={() => create(true)}
        />
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  filter: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12 },
  grid: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 12,
  },
  gridRow: { flex: 1, minHeight: 0, flexDirection: "row", gap: 12 },
  dragCard: {
    position: "absolute",
    zIndex: 10,
    elevation: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 10,
  },
  dragTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    includeFontPadding: false,
  },
});
