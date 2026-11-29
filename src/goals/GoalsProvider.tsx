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
  remove: (id: number) => Promise<void>;
};
const GoalsContext = createContext<GoalsContextValue | null>(null);

export function GoalsProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const repository = useMemo(() => new GoalRepository(database), [database]);
  const { reload: reloadCoins } = useCoins();
  const [goals, setGoals] = useState<Goal[]>([]);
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
        setGoals(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError("Не удалось загрузить цели. Повторите попытку.");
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
        throw new Error("Дождитесь сохранения предыдущего изменения.");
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
    <GoalsContext.Provider
      value={{
        goals,
        loading,
        busy,
        error,
        reload,
        create: (input) => mutate(() => repository.create(input)),
        update: (id, input) => mutate(() => repository.update(id, input)),
        setProgress: (id, progress) =>
          mutate(() => repository.setProgress(id, progress)),
        purchase: (id, price, requestKey) =>
          mutate(async () => {
            await repository.purchase(id, price, requestKey);
          }),
        remove: (id) => mutate(() => repository.remove(id)),
      }}
    >
      {children}
    </GoalsContext.Provider>
  );
}

export function useGoals(): GoalsContextValue {
  const context = useContext(GoalsContext);
  if (!context) throw new Error("Хранилище целей недоступно.");
  return context;
}
