import { OrbitEmptyState } from "../components/OrbitEmptyState";
import { OnboardingOffer } from "../onboarding/OnboardingOffer";
import { ReminderStatus } from "../reminders/ReminderStatus";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMemo } from "react";
import { useTaskDate } from "../navigation/TaskDateProvider";
import { StyleSheet, View } from "react-native";

import { FloatingAddButton } from "../components/FloatingAddButton";
import { LoadState, Screen } from "../components/ui";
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
  const { tasks, loading, error, busy, reload } = useTasks();
  const planned = useMemo(
    () => tasks.filter((task) => task.scheduledDate === selectedDate),
    [tasks, selectedDate],
  );
  const disabled = busy || loading || !!error;

  const header = (
    <View style={styles.header}>
      <OnboardingOffer />
      <ReminderStatus onSettings={() => navigation.navigate("Settings")} />
      <WeekCalendar
        selected={selectedDate}
        today={today}
        onSelect={setSelectedDate}
      />
      <LoadState loading={loading} error={error} retry={() => void reload()} />
    </View>
  );

  return (
    <Screen top={false}>
      <TaskList
        tasks={loading || error ? [] : planned}
        today={today}
        showDate={false}
        header={header}
        empty={
          !loading && !error ? (
            <OrbitEmptyState
              title="На этот день задач нет"
              description="Добавь задачу или выбери другую дату."
              label="Создать задачу"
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
        label="Создать задачу"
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
  header: { gap: 16 },
});
