import { useState, type ReactElement } from "react";
import { ListDisclosure } from "../components/controls";
import type { TourSection } from "../onboarding/steps";
import { useCoins } from "../coins/CoinsProvider";
import { ReorderableCollection } from "../components/ReorderableCollection";
import type { Task } from "./model";
import { TaskRow } from "./TaskRow";
import { useTasks } from "./TasksProvider";

type ListItem = Task | { id: 0; heading: true };
function taskGroup(item: ListItem) {
  if ("heading" in item) return null;
  return item.completedAt ? "completed" : "active";
}
export function TaskList({
  tasks,
  today,
  header,
  empty,
  onEdit,
  reorderable = true,
  showProject = true,
  showDate = true,
  collapseCompleted = false,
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
  collapseCompleted?: boolean;
  tourTaskId?: number;
  tourSection?: TourSection;
}) {
  const [expanded, setExpanded] = useState(false);
  const completed = collapseCompleted
    ? tasks.filter((task) => task.completedAt)
    : [];
  const active = collapseCompleted
    ? tasks.filter((task) => !task.completedAt)
    : tasks;
  const items: ListItem[] = completed.length
    ? [...active, { id: 0, heading: true }, ...(expanded ? completed : [])]
    : active;
  const coins = useCoins();
  const { busy, reorder, reload } = useTasks();
  return (
    <ReorderableCollection
      tourSection={tourSection}
      reorderable={reorderable}
      onRefresh={async () => {
        await Promise.all([reload(), coins.reload()]);
      }}
      items={items}
      busy={busy}
      onReorder={reorder}
      reorderGroup={collapseCompleted ? taskGroup : undefined}
      header={header}
      empty={empty}
      renderRow={(task, controls) =>
        "heading" in task ? (
          <ListDisclosure
            label={`Выполненные · ${completed.length}`}
            expanded={expanded}
            disabled={controls.disabled}
            onPress={() => setExpanded((value) => !value)}
          />
        ) : (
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
        )
      }
    />
  );
}
