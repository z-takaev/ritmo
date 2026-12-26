import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";

import { useCoins } from "../coins/CoinsProvider";
import { useFeedback } from "../components/FeedbackProvider";
import { useOptimisticItems } from "../components/useOptimisticItems";
import { useCompletionSound } from "../tasks/useCompletionSound";
import type { Habit, HabitInput } from "./model";
import { HabitRepository } from "./repository";

type HabitsContextValue = {
  habits: Habit[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  reload: () => Promise<void>;
  create: (input: HabitInput) => Promise<void>;
  update: (
    id: number,
    input: HabitInput,
    effectiveFrom: string,
  ) => Promise<void>;
  pause: (id: number, paused: boolean) => Promise<void>;
  remove: (id: number) => Promise<void>;
  reorder: (ids: readonly number[]) => Promise<void>;
  setCount: (
    id: number,
    date: string,
    count: number,
    expectedCount: number,
    requestKey: string,
  ) => Promise<void>;
  setCompleted: (id: number, date: string, completed: boolean) => Promise<void>;
};
const Context = createContext<HabitsContextValue | null>(null);
export function HabitsProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const feedback = useFeedback();
  const repository = useMemo(() => new HabitRepository(db), [db]);
  const { reload: reloadCoins } = useCoins();
  const playCompletionSound = useCompletionSound();
  const load = useCallback(() => repository.list(), [repository]);
  const {
    items: habits,
    loading,
    busy,
    error,
    reload,
    mutate,
    removeItem,
  } = useOptimisticItems<Habit>(
    load,
    "Не удалось загрузить привычки. Повторите попытку.",
    reloadCoins,
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<HabitsContextValue>(() => {
    function announce(id: number, earned: number) {
      playCompletionSound();
      feedback.show({
        key: `habits:complete:${id}`,
        message: "Привычка выполнена",
        earned,
      });
    }
    return {
      pause: (id, paused) =>
        mutate(async () => {
          const result = await repository.setPaused(id, paused);
          if (!result) return;
          const messages = {
            pending: "Пауза начнётся завтра",
            paused: "Привычка на паузе",
            cancelled: "Пауза отменена",
            resumed: "Привычка возобновлена",
          };
          feedback.dismiss(`habits:complete:${id}`);
          feedback.show({
            key: `habits:pause:${id}`,
            message: messages[result],
          });
        }),
      habits,
      loading,
      busy,
      error,
      reload,
      create: (input) => mutate(() => repository.create(input)),
      update: (id, input, effectiveFrom) =>
        mutate(() => repository.update(id, input, effectiveFrom)),
      remove: async (id) => {
        const restore = await removeItem(
          id,
          () => repository.remove(id),
          () => repository.restore(id),
        );
        feedback.dismiss(`habits:complete:${id}`);
        feedback.dismiss(`habits:pause:${id}`);
        feedback.show({
          key: `habits:delete:${id}`,
          message: "Привычка удалена",
          actionLabel: "Восстановить",
          action: restore,
        });
      },
      reorder: (ids) => mutate(() => repository.reorder(ids)),
      setCount: (id, date, count, expectedCount, requestKey) =>
        mutate(async () => {
          const { changed, amount } = await repository.recordCount(
            id,
            date,
            count,
            expectedCount,
            requestKey,
          );
          if (changed && count > expectedCount) announce(id, amount);
          else if (changed) feedback.dismiss(`habits:complete:${id}`);
        }, "all"),
      setCompleted: (id, date, completed) =>
        mutate(async () => {
          const { changed, amount } = await repository.recordCompletion(
            id,
            date,
            completed,
          );
          if (changed && completed) announce(id, amount);
          else if (changed) feedback.dismiss(`habits:complete:${id}`);
        }, "all"),
    };
  }, [
    habits,
    loading,
    busy,
    error,
    reload,
    mutate,
    repository,
    playCompletionSound,
    feedback,
    removeItem,
  ]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useHabits(): HabitsContextValue {
  const value = useContext(Context);
  if (!value) throw new Error("Хранилище привычек недоступно.");
  return value;
}

export const HabitsScope = Context.Provider;
