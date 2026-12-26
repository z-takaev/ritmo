import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";

import { useCoins } from "../coins/CoinsProvider";
import { useFeedback } from "../components/FeedbackProvider";
import { useOptimisticItems } from "../components/useOptimisticItems";
import type { MatrixGroup } from "../matrix/model";
import { useDayCelebration } from "../newYear/Confetti";
import type { Task, TaskInput } from "./model";
import { TaskRepository } from "./repository";
import { useCompletionSound } from "./useCompletionSound";
import { useToday } from "./useToday";

type TasksContextValue = {
  tasks: Task[];
  loadMonth: (date: string) => void;
  loading: boolean;
  busy: boolean;
  error: string | null;
  reload: () => Promise<void>;
  create: (input: TaskInput) => Promise<void>;
  update: (id: number, input: TaskInput, following?: boolean) => Promise<void>;
  checkItem: (id: number, itemId: string, completed: boolean) => Promise<void>;
  setCompleted: (id: number, completed: boolean) => Promise<void>;
  remove: (id: number, following?: boolean) => Promise<void>;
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
  const { celebrate, confetti } = useDayCelebration();
  const today = useToday();
  const month = useRef<string | undefined>(undefined);
  const load = useCallback(
    () => repository.list(month.current, today),
    [repository, today],
  );
  const {
    items: tasks,
    loading,
    busy,
    error,
    reload,
    mutate,
    removeItem,
    getItems,
    change,
  } = useOptimisticItems<Task>(
    load,
    "Не удалось загрузить задачи. Повторите попытку.",
    reloadCoins,
  );

  const loadMonth = useCallback(
    (date: string) => {
      if (month.current === date) return;
      month.current = date;
      if (getItems().some((task) => task.seriesId)) void reload();
    },
    [getItems, reload],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<TasksContextValue>(
    () => ({
      tasks,
      loadMonth,
      loading,
      busy,
      error,
      reload,
      create: (input) => mutate(() => repository.create(input)),
      update: (id, input, following) =>
        mutate(() => repository.update(id, input, following)),
      checkItem: (id, itemId, completed) =>
        mutate(() => repository.checkItem(id, itemId, completed)),
      setCompleted: async (id, completed) => {
        let earned = 0;
        let completedAt: string | null = null;
        await mutate(async () => {
          const {
            changed,
            amount,
            completedAt: timestamp,
          } = await repository.recordCompletion(id, completed);
          if (completed && changed) {
            playCompletionSound();
            completedAt = timestamp;
            earned = amount;
          }
        }, "all");
        feedback.dismiss(`tasks:complete:${id}`);
        if (completedAt) {
          const expected = completedAt;
          celebrate(getItems(), id, expected);
          feedback.show({
            key: `tasks:complete:${id}`,
            message: "Задача выполнена",
            earned,
            actionLabel: "Отменить",
            action: () =>
              mutate(async () => {
                await repository.setCompleted(id, false, expected);
              }, "all"),
          });
        }
      },
      remove: async (id, following) => {
        if (following) {
          await mutate(async () => {
            const restore = await repository.deleteFollowing(id);
            feedback.show({
              key: `tasks:delete:${id}`,
              message: "Повторы удалены",
              actionLabel: "Восстановить",
              action: () => mutate(restore),
            });
          });
          return;
        }
        const restore = await removeItem(
          id,
          () => repository.delete(id),
          () => repository.restore(id),
        );
        feedback.dismiss(`tasks:complete:${id}`);
        feedback.show({
          key: `tasks:delete:${id}`,
          message: "Задача удалена",
          actionLabel: "Восстановить",
          action: restore,
        });
      },
      moveToMatrix: (id, quadrant) =>
        change(
          (items) =>
            items.map((item) =>
              item.id === id ? { ...item, matrixQuadrant: quadrant } : item,
            ),
          () => repository.moveToMatrix(id, quadrant),
        ),
      reorder: (ids) => mutate(() => repository.reorder(ids)),
    }),
    [
      tasks,
      loadMonth,
      loading,
      busy,
      error,
      reload,
      mutate,
      repository,
      playCompletionSound,
      celebrate,
      feedback,
      removeItem,
      getItems,
      change,
    ],
  );

  return (
    <TasksContext.Provider value={value}>
      {children}
      {confetti}
    </TasksContext.Provider>
  );
}

export function useTasks(): TasksContextValue {
  const context = useContext(TasksContext);
  if (!context) throw new Error("Хранилище задач недоступно.");
  return context;
}

export const TasksScope = TasksContext.Provider;
