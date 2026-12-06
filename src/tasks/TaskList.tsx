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
}: {
  tasks: Task[];
  today: string;
  header: ReactElement;
  empty: ReactElement;
  onEdit: (id: number) => void;
}) {
  const coins = useCoins();
  const { busy, reorder, reload } = useTasks();
  return (
    <ReorderableCollection
      onRefresh={async () => {
        await Promise.all([reload(), coins.reload()]);
      }}
      items={tasks}
      busy={busy}
      onReorder={reorder}
      header={header}
      empty={empty}
      renderRow={(task, controls) => (
        <TaskRow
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
      )}
    />
  );
}
