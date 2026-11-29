import { useCoins } from '../coins/CoinsProvider';
import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { Task, TaskInput } from './model';
import { TaskRepository } from './repository';
import { useCompletionSound } from './useCompletionSound';

type TasksContextValue = {
  tasks: Task[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  reload: () => Promise<void>;
  create: (input: TaskInput) => Promise<void>;
  update: (id: number, input: TaskInput) => Promise<void>;
  setCompleted: (id: number, completed: boolean) => Promise<void>;
  remove: (id: number) => Promise<void>;
  reorder: (ids: readonly number[]) => Promise<void>;
};
const TasksContext = createContext<TasksContextValue | null>(null);

export function TasksProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const repository = useMemo(() => new TaskRepository(database), [database]);
  const { reload: reloadCoins } = useCoins();
  const playCompletionSound = useCompletionSound();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const generation = useRef(0);

  const reload = useCallback(async () => {
    const request = ++generation.current;
    try {
      const data = await repository.list();
      if (request === generation.current) {
        setTasks(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError('Не удалось загрузить задачи. Повторите попытку.');
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [repository]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const mutate = useCallback(
    async (operation: () => Promise<void>) => {
      if (locked.current)
        throw new Error('Дождитесь сохранения предыдущего изменения.');
      locked.current = true;
      setBusy(true);
      try {
        await operation();
        await Promise.all([reload(), reloadCoins()]);
      } finally {
        locked.current = false;
        setBusy(false);
      }
    },
    [reload, reloadCoins],
  );

  return (
    <TasksContext.Provider
      value={{
        tasks,
        loading,
        busy,
        error,
        reload,
        create: (input) => mutate(() => repository.create(input)),
        update: (id, input) => mutate(() => repository.update(id, input)),
        setCompleted: (id, completed) =>
          mutate(async () => {
            const changed = await repository.setCompleted(id, completed);
            if (completed && changed) playCompletionSound();
          }),
        remove: (id) => mutate(() => repository.delete(id)),
        reorder: (ids) => mutate(() => repository.reorder(ids)),
      }}
    >
      {children}
    </TasksContext.Provider>
  );
}

export function useTasks(): TasksContextValue {
  const context = useContext(TasksContext);
  if (!context) throw new Error('Хранилище задач недоступно.');
  return context;
}
