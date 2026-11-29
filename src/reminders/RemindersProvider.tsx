import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import { useTasks } from "../tasks/TasksProvider";
import { desiredReminders, reconcileReminders } from "./model";
import { notificationAdapter, requestReminderPermission } from "./native";
const Context = createContext<{
  error: string | null;
  retry: () => Promise<void>;
  requestPermission: () => Promise<void>;
} | null>(null);
let queue = Promise.resolve();
export function RemindersProvider({ children }: PropsWithChildren) {
  const { tasks, loading, error: taskError } = useTasks();
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const sync = useCallback(async () => {
    if (loading || taskError) return;
    const current = ++generation.current;
    const next = queue.then(() =>
      reconcileReminders(notificationAdapter, desiredReminders(tasks)),
    );
    queue = next.catch(() => {});
    try {
      await next;
      if (generation.current === current) setError(null);
    } catch (error) {
      if (generation.current === current)
        setError(
          error instanceof Error
            ? error.message
            : "Не удалось настроить напоминания.",
        );
    }
  }, [tasks, loading, taskError]);
  useEffect(() => {
    void sync();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });
    return () => {
      generation.current++;
      subscription.remove();
    };
  }, [sync]);
  return (
    <Context.Provider
      value={{
        error,
        retry: sync,
        requestPermission: requestReminderPermission,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useReminders() {
  const context = useContext(Context);
  if (!context) throw new Error("Напоминания недоступны.");
  return context;
}
