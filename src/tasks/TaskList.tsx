import type { ReactElement } from 'react';
import { ReorderableCollection } from '../components/ReorderableCollection';
import type { Task } from './model';
import { TaskRow } from './TaskRow';
import { useTasks } from './TasksProvider';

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
  const { busy, reorder } = useTasks();
  return (
    <ReorderableCollection
      items={tasks}
      busy={busy}
      onReorder={reorder}
      header={header}
      empty={empty}
      renderRow={(task, controls) => (
        <TaskRow
          task={task}
          today={today}
          onEdit={() => onEdit(task.id)}
          drag={controls.drag}
          interactionDisabled={controls.disabled}
          canMoveUp={controls.canMoveUp}
          canMoveDown={controls.canMoveDown}
          onMove={controls.onMove}
        />
      )}
    />
  );
}
