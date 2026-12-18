import { useFeedbackAudio } from "../tasks/CompletionAudioProvider";
import { useOptimisticItems } from "../components/useOptimisticItems";
import { restoreInOrder } from "../components/optimisticCollection";
import { useFeedback } from "../components/FeedbackProvider";
import { useToday } from "../tasks/useToday";
import { AppState } from "react-native";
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

import type { Goal, GoalInput } from "./model";
import { GoalRepository } from "./repository";

type GoalsContextValue = {
  goals: Goal[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  reload: () => Promise<void>;
  create: (input: GoalInput) => Promise<void>;
  update: (id: number, input: GoalInput) => Promise<void>;
  setProgress: (id: number, progress: number) => Promise<void>;
  purchase: (id: number, price: number, requestKey: string) => Promise<void>;
  cancelPurchase: (id: number, operationId: number) => Promise<void>;
  reorder: (ids: readonly number[]) => Promise<void>;
  remove: (id: number) => Promise<void>;
};
const GoalsContext = createContext<GoalsContextValue | null>(null);

export function GoalsProvider({ children }: PropsWithChildren) {
  const today = useToday();
  const { reward: playRewardSound } = useFeedbackAudio();
  const database = useSQLiteContext();
  const feedback = useFeedback();
  const repository = useMemo(() => new GoalRepository(database), [database]);
  const { reload: reloadCoins } = useCoins();
  const {
    items: goals,
    setItems: setGoals,
    state: collectionState,
    change,
  } = useOptimisticItems<Goal>();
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
        setGoals(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError("Не удалось загрузить цели. Повторите попытку.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [repository, collectionState, setGoals]);

  useEffect(() => {
    void reload();
  }, [reload, today]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
    });
    return () => subscription.remove();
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

  const value = useMemo<GoalsContextValue>(
    () => ({
      goals,
      loading,
      busy,
      error,
      reload,
      create: (input) => mutate(() => repository.create(input)),
      update: (id, input) => mutate(() => repository.update(id, input)),
      setProgress: (id, progress) =>
        mutate(async () => {
          const completed = await repository.setProgress(id, progress);
          if (completed) playRewardSound();
        }),
      purchase: (id, price, requestKey) =>
        mutate(async () => {
          const changed = await repository.purchase(id, price, requestKey);
          if (changed) playRewardSound();
        }, "all"),
      cancelPurchase: (id, operationId) =>
        mutate(async () => {
          await repository.cancelPurchase(id, operationId);
        }, "all"),
      reorder: (ids) => mutate(() => repository.reorder(ids)),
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
        feedback.dismiss(`goals:complete:${id}`);
        feedback.show({
          key: `goals:delete:${id}`,
          message: "Цель удалена",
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
    }),
    [
      goals,
      loading,
      busy,
      error,
      reload,
      mutate,
      repository,
      playRewardSound,
      feedback,
      collectionState,
      change,
    ],
  );

  return (
    <GoalsContext.Provider value={value}>{children}</GoalsContext.Provider>
  );
}

export function useGoals(): GoalsContextValue {
  const context = useContext(GoalsContext);
  if (!context) throw new Error("Хранилище целей недоступно.");
  return context;
}

export const GoalsScope = GoalsContext.Provider;
