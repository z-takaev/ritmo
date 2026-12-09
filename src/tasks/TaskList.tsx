import { Text, View } from "react-native";
import type { TourSection } from "../onboarding/steps";
import { useTheme } from "../theme/ThemeProvider";
import { ui } from "../components/ui";
import { useCoins } from "../coins/CoinsProvider";
import type { ReactElement } from "react";
import { ReorderableCollection } from "../components/ReorderableCollection";
import type { Task } from "./model";
import { TaskRow } from "./TaskRow";
import { useTasks } from "./TasksProvider";

export function TaskList({
  tasks,
  today,
  header,
  empty,
  onEdit,
  reorderable = true,
  showProject = true,
  showDate = true,
  groupByCompletion = false,
  showCompletionHeading = true,
  tourTaskId,
  tourSection,
}: {
  reorderable?: boolean;
  tasks: Task[];
  today: string;
  header: ReactElement;
  empty: ReactElement;
  onEdit: (id: number) => void;
  showProject?: boolean;
  showDate?: boolean;
  groupByCompletion?: boolean;
  showCompletionHeading?: boolean;
  tourTaskId?: number;
  tourSection?: TourSection;
}) {
  const coins = useCoins();
  const { colors } = useTheme();
  const { busy, reorder, reload } = useTasks();
  return (
    <ReorderableCollection
      tourSection={tourSection}
      reorderable={reorderable}
      onRefresh={async () => {
        await Promise.all([reload(), coins.reload()]);
      }}
      items={tasks}
      busy={busy}
      onReorder={reorder}
      reorderGroup={
        groupByCompletion
          ? (task) => (task.completedAt ? "completed" : "active")
          : undefined
      }
      header={header}
      empty={empty}
      renderRow={(task, controls) => (
        <View>
          {groupByCompletion &&
            showCompletionHeading &&
            controls.isFirst &&
            task.completedAt && (
              <Text
                accessibilityRole="header"
                style={[
                  ui.caption,
                  { color: colors.secondary, paddingVertical: 12 },
                ]}
              >
                Выполненные
              </Text>
            )}
          <TaskRow
            tourTarget={task.id === tourTaskId}
            showProject={showProject}
            showDate={showDate}
            task={task}
            isFirst={controls.isFirst}
            isLast={controls.isLast}
            today={today}
            onEdit={() => onEdit(task.id)}
            interactionDisabled={controls.disabled}
            canMoveUp={controls.canMoveUp}
            canMoveDown={controls.canMoveDown}
            onMove={controls.onMove}
          />
        </View>
      )}
    />
  );
}
