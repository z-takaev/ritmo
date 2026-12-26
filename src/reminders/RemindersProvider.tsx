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
import {
  notificationAdapter,
  requestReminderPermission,
  manageReminderNotifications,
} from "./native";
const Context = createContext<{
  error: string | null;
  permissionGranted: boolean | null;
  retry: () => Promise<void>;
  requestPermission: () => Promise<void>;
  managePermission: () => Promise<void>;
} | null>(null);
let queue = Promise.resolve();
export function RemindersProvider({ children }: PropsWithChildren) {
  const { tasks, loading, error: taskError } = useTasks();
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const sync = useCallback(async () => {
    if (loading || taskError) return;
    const current = ++generation.current;
    const next = queue.then(async () => {
      const granted = await notificationAdapter.permitted();
      if (generation.current === current) setPermissionGranted(granted);
      await reconcileReminders(notificationAdapter, desiredReminders(tasks));
    });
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
        permissionGranted,
        retry: sync,
        managePermission: async () => {
          const result = await manageReminderNotifications();
          setPermissionGranted(result.granted);
          await sync();
        },
        requestPermission: async () => {
          await requestReminderPermission();
          setPermissionGranted(true);
        },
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

export const RemindersScope = Context.Provider;
