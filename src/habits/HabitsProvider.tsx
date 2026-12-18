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
  const {
    items: habits,
    setItems: setHabits,
    state: collectionState,
    change,
  } = useOptimisticItems<Habit>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const generation = useRef(0);
  const reload = useCallback(async () => {
    if (collectionState.current.pending) return;
    const request = ++generation.current;
    try {
      const data = await repository.list();
      if (request === generation.current) {
        setHabits(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError("Не удалось загрузить привычки. Повторите попытку.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [repository, collectionState, setHabits]);
  useEffect(() => {
    void reload();
  }, [reload]);
  const mutate = useCallback(
    async (
      operation: () => Promise<void>,
      refresh: "items" | "all" | "none" = "items",
    ) => {
      if (lock.current)
        throw new Error("Дождитесь сохранения предыдущего изменения.");
      lock.current = true;
      setBusy(true);
      try {
        await operation();
        if (refresh === "all") await Promise.all([reload(), reloadCoins()]);
        else if (refresh === "items") await reload();
      } finally {
        lock.current = false;
        setBusy(false);
      }
    },
    [reload, reloadCoins],
  );
  const value = useMemo<HabitsContextValue>(
    () => ({
      habits,
      loading,
      busy,
      error,
      reload,
      create: (input) => mutate(() => repository.create(input)),
      update: (id, input, effectiveFrom) =>
        mutate(() => repository.update(id, input, effectiveFrom)),
      remove: async (id) => {
        const removed = collectionState.current.items.find(
          (item) => item.id === id,
        );
        if (!removed) throw new Error("Элемент недоступен.");
        await mutate(() => {
          generation.current++;
          return change(
            (items) => items.filter((item) => item.id !== id),
            () => repository.remove(id),
          );
        }, "none");
        feedback.dismiss(`habits:complete:${id}`);
        feedback.show({
          key: `habits:delete:${id}`,
          message: "Привычка удалена",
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
      reorder: (ids) => mutate(() => repository.reorder(ids)),
      setCount: (id, date, count, expectedCount, requestKey) =>
        mutate(async () => {
          const changed = await repository.setCount(
            id,
            date,
            count,
            expectedCount,
            requestKey,
          );
          if (changed && count > expectedCount) playCompletionSound();
        }, "all"),
      setCompleted: (id, date, completed) =>
        mutate(async () => {
          const changed = await repository.setCompleted(id, date, completed);
          if (completed && changed) playCompletionSound();
        }, "all"),
    }),
    [
      habits,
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

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useHabits(): HabitsContextValue {
  const value = useContext(Context);
  if (!value) throw new Error("Хранилище привычек недоступно.");
  return value;
}

export const HabitsScope = Context.Provider;
