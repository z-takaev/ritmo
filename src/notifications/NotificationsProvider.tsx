import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AppState } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { useTasks } from "../tasks/TasksProvider";
import { useHabits } from "../habits/HabitsProvider";
import { useGoals } from "../goals/GoalsProvider";
import { dueNotificationEvents } from "./events";
import { inTransaction } from "../database/transaction";
import { NotificationRepository, type AppNotification } from "./repository";
type NotificationsContext = {
  items: AppNotification[];
  error: string | null;
  unread: number;
  reload: () => Promise<void>;
  markRead: (keys: string[]) => Promise<void>;
  remove: (key?: string) => Promise<void>;
};
const Context = createContext<NotificationsContext | null>(null);
export function NotificationsProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const repository = useMemo(
    () => new NotificationRepository(database),
    [database],
  );
  const { tasks, loading: tasksLoading, busy: tasksBusy } = useTasks();
  const { habits, loading: habitsLoading, busy: habitsBusy } = useHabits();
  const { goals, loading: goalsLoading, busy: goalsBusy } = useGoals();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const reload = useCallback(async () => {
    const request = ++generation.current;
    try {
      const data = await repository.list();
      if (request === generation.current) {
        setItems(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError("Не удалось загрузить уведомления. Повторите попытку.");
    }
  }, [repository]);
  const synchronize = useCallback(async () => {
    if (
      tasksLoading ||
      habitsLoading ||
      goalsLoading ||
      tasksBusy ||
      habitsBusy ||
      goalsBusy
    )
      return;
    try {
      const now = new Date();
      await inTransaction(database, (connection) =>
        connection.runAsync(
          "INSERT OR IGNORE INTO app_metadata VALUES ('notifications_started_at', ?)",
          now.toISOString(),
        ),
      );
      const [metadata] = await database.getAllAsync<{ value: string }>(
        "SELECT value FROM app_metadata WHERE key = 'notifications_started_at'",
      );
      const started = metadata?.value ?? now.toISOString();
      await repository.add(dueNotificationEvents(tasks, habits, started, now));
      await reload();
    } catch {
      setError("Не удалось обновить уведомления. Повторите попытку.");
    }
  }, [
    database,
    repository,
    reload,
    tasks,
    habits,
    goals,
    tasksLoading,
    habitsLoading,
    goalsLoading,
    tasksBusy,
    habitsBusy,
    goalsBusy,
  ]);
  useEffect(() => {
    void synchronize();
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void synchronize();
    }, 30_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void synchronize();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [synchronize]);
  const markRead = useCallback(
    async (keys: string[]) => {
      await repository.markRead(keys);
      await reload();
    },
    [repository, reload],
  );
  const remove = useCallback(
    async (key?: string) => {
      await repository.remove(key);
      await reload();
    },
    [repository, reload],
  );
  return (
    <Context.Provider
      value={{
        items,
        error,
        unread: items.filter((item) => !item.read_at).length,
        reload: synchronize,
        markRead,
        remove,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useNotifications() {
  const value = useContext(Context);
  if (!value) throw new Error("Хранилище уведомлений недоступно.");
  return value;
}
