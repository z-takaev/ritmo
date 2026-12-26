import { EmptyList } from "../components/EmptyList";
import { ReminderStatus } from "../reminders/ReminderStatus";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useMemo } from "react";
import { useTaskDate } from "../navigation/TaskDateProvider";
import { StyleSheet, View } from "react-native";

import { FloatingAddButton } from "../components/FloatingAddButton";
import { LoadState, Screen } from "../components/ui";
import { HeaderProgress } from "../components/HeaderProgress";
import { WeekCalendar } from "../components/WeekCalendar";
import type { RootStackParams } from "../navigation/types";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";

export function TasksScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const today = useToday();
  const { selectedDate, setSelectedDate } = useTaskDate();
  const { tasks, loading, error, busy, reload, loadMonth } = useTasks();
  const month = selectedDate.slice(0, 7);
  useFocusEffect(
    useCallback(() => loadMonth?.(month + "-01"), [month, loadMonth]),
  );
  const planned = useMemo(
    () => tasks.filter((task) => task.scheduledDate === selectedDate),
    [tasks, selectedDate],
  );
  const disabled = busy || loading || !!error;
  const header = (
    <View style={styles.header}>
      <ReminderStatus onSettings={() => navigation.navigate("Settings")} />
      <WeekCalendar
        selected={selectedDate}
        today={today}
        onSelect={setSelectedDate}
      />
      <HeaderProgress section="Tasks" />
      <LoadState loading={loading} error={error} retry={() => void reload()} />
    </View>
  );

  return (
    <Screen top={false}>
      <TaskList
        collapseCompleted
        tasks={loading || error ? [] : planned}
        today={today}
        showDate={false}
        header={header}
        empty={
          !loading && !error ? (
            <EmptyList
              taskList
              icon="calendar"
              title={
                selectedDate === today
                  ? "Что в планах на сегодня?"
                  : selectedDate > today
                    ? "Что запланируем на этот день?"
                    : "На этот день задач нет"
              }
              label="Добавить задачу"
              disabled={disabled}
              onPress={() =>
                navigation.navigate("TaskForm", {
                  initialDate: selectedDate,
                })
              }
            />
          ) : (
            <View />
          )
        }
        onEdit={(id) => navigation.navigate("TaskForm", { taskId: id })}
      />
      <FloatingAddButton
        onVoicePress={() =>
          navigation.navigate("TaskForm", {
            startDictation: true,
            initialDate: selectedDate,
          })
        }
        label="Добавить задачу"
        disabled={disabled}
        onPress={() =>
          navigation.navigate("TaskForm", {
            initialDate: selectedDate,
          })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 12 },
});
