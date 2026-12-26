import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";
import { AppState } from "react-native";

import { useCoins } from "../coins/CoinsProvider";
import { useFeedback } from "../components/FeedbackProvider";
import { useOptimisticItems } from "../components/useOptimisticItems";
import { useFeedbackAudio } from "../tasks/CompletionAudioProvider";
import { useToday } from "../tasks/useToday";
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
  const load = useCallback(() => repository.list(), [repository]);
  const {
    items: goals,
    loading,
    busy,
    error,
    reload,
    mutate,
    removeItem,
  } = useOptimisticItems<Goal>(
    load,
    "Не удалось загрузить награды. Повторите попытку.",
    reloadCoins,
  );

  useEffect(() => {
    void reload();
  }, [reload, today]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
    });
    return () => subscription.remove();
  }, [reload]);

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
        const restore = await removeItem(
          id,
          () => repository.remove(id),
          () => repository.restore(id),
        );
        feedback.dismiss(`goals:complete:${id}`);
        feedback.show({
          key: `goals:delete:${id}`,
          message: "Награда удалена",
          actionLabel: "Восстановить",
          action: restore,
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
      removeItem,
    ],
  );

  return (
    <GoalsContext.Provider value={value}>{children}</GoalsContext.Provider>
  );
}

export function useGoals(): GoalsContextValue {
  const context = useContext(GoalsContext);
  if (!context) throw new Error("Хранилище наград недоступно.");
  return context;
}

export const GoalsScope = GoalsContext.Provider;
