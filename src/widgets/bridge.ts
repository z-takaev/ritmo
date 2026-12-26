import { requireOptionalNativeModule } from "expo-modules-core";
import { randomUUID } from "expo-crypto";
import {
  openDatabaseAsync,
  useSQLiteContext,
  type SQLiteDatabase,
} from "expo-sqlite";
import { useEffect } from "react";
import { Linking } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { DATABASE_NAME, SCHEMA_VERSION } from "../database/migrations";
import { TaskRepository } from "../tasks/repository";
import { HabitRepository } from "../habits/repository";
import { SettingsRepository } from "../settings/repository";
import { CoinRepository } from "../coins/repository";
import { localDate } from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTaskDate } from "../navigation/TaskDateProvider";
import { useTasks } from "../tasks/TasksProvider";
import { useHabits } from "../habits/HabitsProvider";
import { useCoins } from "../coins/CoinsProvider";
import { useSettings } from "../settings/SettingsProvider";
import { desiredReminders, reconcileReminders } from "../reminders/model";
import { notificationAdapter } from "../reminders/native";
import type { RootStackParams } from "../navigation/types";
import { markFromWidget, widgetData } from "./model";

const widgets = requireOptionalNativeModule<{
  publish: (json: string) => Promise<void>;
  failure: () => Promise<void>;
}>("RitmoWidgets");
let session: { db: SQLiteDatabase; reload: () => Promise<void> } | undefined;
let queue = Promise.resolve();
async function refresh(db: SQLiteDatabase) {
  const tasks = await new TaskRepository(db).list();
  const habits = await new HabitRepository(db).list();
  const balance = await new CoinRepository(db).balance();
  const theme = await new SettingsRepository(db).theme();
  await widgets?.publish(
    JSON.stringify(
      widgetData(tasks, habits, theme, balance, localDate(), randomUUID()),
    ),
  );
  if (session) await session.reload();
  else await reconcileReminders(notificationAdapter, desiredReminders(tasks));
}

export function handleWidget({ command }: { command: string }) {
  queue = queue
    .then(async () => {
      if (!widgets) return;
      const current = session;
      const db =
        current?.db ??
        (await openDatabaseAsync(DATABASE_NAME, {
          useNewConnection: true,
        }));
      try {
        const version = await db.getFirstAsync<{ user_version: number }>(
          "PRAGMA user_version",
        );
        if (version?.user_version !== SCHEMA_VERSION)
          throw new Error("Откройте Ritmo для обновления данных.");
        try {
          await markFromWidget(db, command);
        } finally {
          await refresh(db);
        }
      } finally {
        if (!current) await db.closeAsync();
      }
    })
    .catch(async () => {
      await widgets?.failure();
    });
  return queue;
}
export function useWidgets() {
  const db = useSQLiteContext();
  const { tasks, loading, error, busy, reload: loadTasks } = useTasks();
  const {
    habits,
    loading: habitLoading,
    error: habitError,
    busy: habitBusy,
    reload: loadHabits,
  } = useHabits();
  const {
    balance,
    loading: coinLoading,
    error: coinError,
    reload: loadCoins,
  } = useCoins();
  const { theme } = useSettings();
  const today = useToday();
  useEffect(() => {
    session = {
      db,
      reload: async () => {
        await Promise.all([loadTasks(), loadHabits(), loadCoins()]);
      },
    };
    return () => {
      session = undefined;
    };
  }, [db, loadTasks, loadHabits, loadCoins]);
  useEffect(() => {
    if (
      !widgets ||
      loading ||
      habitLoading ||
      coinLoading ||
      busy ||
      habitBusy ||
      error ||
      habitError ||
      coinError
    )
      return;
    const timer = setTimeout(() => {
      const data = widgetData(
        tasks,
        habits,
        theme,
        balance,
        today,
        randomUUID(),
      );
      void widgets
        .publish(JSON.stringify(data))
        .catch(() => console.warn("Не удалось обновить виджеты."));
    }, 120);
    return () => clearTimeout(timer);
  }, [
    tasks,
    habits,
    theme,
    balance,
    today,
    loading,
    habitLoading,
    coinLoading,
    busy,
    habitBusy,
    error,
    habitError,
    coinError,
  ]);
}

let initialConsumed = false;
export function useWidgetLinks() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { setSelectedDate } = useTaskDate();
  useEffect(() => {
    if (!widgets) return;
    function open(url: string | null | undefined) {
      const target = url?.match(/^ritmo:\/\/widget\/(tasks|habits)(\/add)?$/);
      if (!target || !navigation.isFocused()) return;
      const task = target[1] === "tasks";
      if (task) setSelectedDate(localDate());
      navigation.navigate("Main", { screen: task ? "Tasks" : "Habits" });
      if (target[2]) {
        if (task) navigation.navigate("TaskForm", { initialDate: localDate() });
        else navigation.navigate("HabitForm");
      }
    }
    const listener = Linking.addEventListener("url", ({ url }) => open(url));
    if (!initialConsumed) {
      initialConsumed = true;
      void Linking.getInitialURL().then(open);
    }
    return () => listener.remove();
  }, [navigation, setSelectedDate]);
}
