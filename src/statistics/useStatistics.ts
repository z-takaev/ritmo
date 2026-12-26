import { useFocusEffect } from "@react-navigation/native";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import type { StatisticsSnapshot } from "./model";
import { StatisticsRepository } from "./repository";

export function useStatistics(today: string, details = false) {
  const database = useSQLiteContext();
  const repository = useMemo(
    () => new StatisticsRepository(database),
    [database],
  );
  const [snapshot, setSnapshot] = useState<StatisticsSnapshot>({
    tasks: [],
    habits: [],
    operations: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const reload = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true);
    try {
      const data = await repository.load(details);
      if (request === generation.current) {
        setSnapshot(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError("Не удалось загрузить данные профиля.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [repository, details]);
  useFocusEffect(
    useCallback(() => {
      void reload();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void reload();
      });
      return () => {
        generation.current++;
        subscription.remove();
      };
    }, [reload, today]),
  );
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  return { snapshot, loading, error, reload };
}
