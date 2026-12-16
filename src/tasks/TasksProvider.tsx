import type { MatrixGroup } from "../matrix/model";
import { useOptimisticItems } from "../components/useOptimisticItems";
import { restoreInOrder } from "../components/optimisticCollection";
import { useFeedback } from "../components/FeedbackProvider";
import { useCoins } from "../coins/CoinsProvider";
import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { Task, TaskInput } from "./model";
import { TaskRepository } from "./repository";
import { useCompletionSound } from "./useCompletionSound";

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
  moveToMatrix: (id: number, quadrant: MatrixGroup) => Promise<void>;
  reorder: (ids: readonly number[]) => Promise<void>;
};
const TasksContext = createContext<TasksContextValue | null>(null);

export function TasksProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const feedback = useFeedback();
  const repository = useMemo(() => new TaskRepository(database), [database]);
  const { reload: reloadCoins } = useCoins();
  const playCompletionSound = useCompletionSound();
  const {
    items: tasks,
    setItems: setTasks,
    state: collectionState,
    change,
  } = useOptimisticItems<Task>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const generation = useRef(0);

  const reload = useCallback(async () => {
    if (collectionState.current.pending) return;
    const request = ++generation.current;
    try {
      const data = await repository.list();
      if (request === generation.current) {
        setTasks(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError("Не удалось загрузить задачи. Повторите попытку.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [repository, collectionState, setTasks]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const mutate = useCallback(
    async (
      operation: () => Promise<void>,
      refresh: "items" | "all" | "none" = "items",
    ) => {
      if (locked.current)
        throw new Error("Дождитесь сохранения предыдущего изменения.");
      locked.current = true;
      setBusy(true);
      try {
        await operation();
        if (refresh === "all") await Promise.all([reload(), reloadCoins()]);
        else if (refresh === "items") await reload();
      } finally {
        locked.current = false;
        setBusy(false);
      }
    },
    [reload, reloadCoins],
  );

  const value = useMemo<TasksContextValue>(
    () => ({
      tasks,
      loading,
      busy,
      error,
      reload,
      create: (input) => mutate(() => repository.create(input)),
      update: (id, input) => mutate(() => repository.update(id, input)),
      setCompleted: async (id, completed) => {
        let completedAt: string | null = null;
        await mutate(async () => {
          const changed = await repository.setCompleted(id, completed);
          if (completed && changed) {
            playCompletionSound();
            completedAt = await repository.completionTimestamp(id);
          }
        }, "all");
        feedback.dismiss(`tasks:complete:${id}`);
        if (completedAt) {
          const expected = completedAt;
          feedback.show({
            key: `tasks:complete:${id}`,
            message: "Задача выполнена",
            actionLabel: "Отменить",
            action: () =>
              mutate(async () => {
                await repository.setCompleted(id, false, expected);
              }, "all"),
          });
        }
      },
      remove: async (id) => {
        const removed = collectionState.current.items.find(
          (item) => item.id === id,
        );
        if (!removed) throw new Error("Элемент недоступен.");
        await mutate(() => {
          generation.current++;
          return change(
            (items) => items.filter((item) => item.id !== id),
            () => repository.delete(id),
          );
        }, "none");
        feedback.dismiss(`tasks:complete:${id}`);
        feedback.show({
          key: `tasks:delete:${id}`,
          message: "Задача удалена",
          actionLabel: "Восстановить",
          action: () =>
            mutate(() => {
              generation.current++;
              return change(
                (items) => restoreInOrder(items, removed),
                () => repository.restore(id),
              );
            }, "none"),
        });
      },
      moveToMatrix: (id, quadrant) =>
        mutate(() => {
          generation.current++;
          return change(
            (items) =>
              items.map((item) =>
                item.id === id ? { ...item, matrixQuadrant: quadrant } : item,
              ),
            () => repository.moveToMatrix(id, quadrant),
          );
        }, "none"),
      reorder: (ids) => mutate(() => repository.reorder(ids)),
    }),
    [
      tasks,
      loading,
      busy,
      error,
      reload,
      mutate,
      repository,
      playCompletionSound,
      feedback,
      collectionState,
      change,
    ],
  );

  return (
    <TasksContext.Provider value={value}>{children}</TasksContext.Provider>
  );
}

export function useTasks(): TasksContextValue {
  const context = useContext(TasksContext);
  if (!context) throw new Error("Хранилище задач недоступно.");
  return context;
}
