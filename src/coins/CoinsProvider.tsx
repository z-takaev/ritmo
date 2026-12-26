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

import type { CoinOperation, CoinRates } from "./ledger";
import { CoinRepository } from "./repository";
import { readTotalExperience } from "../statistics/repository";

type CoinsValue = {
  totalExperience: number | null;
  balance: number;
  rates: CoinRates;
  history: CoinOperation[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setBalance: (
    amount: number,
    requestKey: string,
    expectedBalance: number,
  ) => Promise<void>;
  saveRates: (rates: CoinRates) => Promise<void>;
};
const Context = createContext<CoinsValue | null>(null);
export function CoinsProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const repository = useMemo(() => new CoinRepository(db), [db]);
  const [state, setState] = useState({
    balance: 0,
    totalExperience: null as number | null,
    rates: { low: 5, medium: 10, high: 20 },
    history: [] as CoinOperation[],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const reload = useCallback(async () => {
    const current = ++request.current;
    try {
      const [balance, rates, history, totalExperience] = await Promise.all([
        repository.balance(),
        repository.rates(),
        repository.history(),
        readTotalExperience(db).catch(() => null),
      ]);
      if (current === request.current) {
        setState({ balance, rates, history, totalExperience });
        setError(null);
      }
    } catch {
      if (current === request.current)
        setError("Не удалось загрузить монеты. Повторите попытку.");
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [db, repository]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return (
    <Context.Provider
      value={{
        ...state,
        loading,
        error,
        reload,
        setBalance: async (amount, requestKey, expectedBalance) => {
          await repository.setBalance(amount, requestKey, expectedBalance);
          await reload();
        },
        saveRates: async (rates) => {
          await repository.saveRates(rates);
          await reload();
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useCoins(): CoinsValue {
  const value = useContext(Context);
  if (!value) throw new Error("Журнал монет недоступен.");
  return value;
}

export const CoinsScope = Context.Provider;
