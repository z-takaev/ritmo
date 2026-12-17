import { EmptyList } from "../components/EmptyList";
import { OnboardingOffer } from "../onboarding/OnboardingOffer";
import { TourExampleTask } from "../onboarding/TourExampleTask";
import { useOptionalTour } from "../onboarding/TourContext";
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
  const tour = useOptionalTour();
  const tourTaskId =
    tour?.step === 1
      ? planned.find((task) => !task.completedAt)?.id
      : undefined;
  const showExample = tour?.step === 1 && tourTaskId === undefined;

  const header = (
    <View style={styles.header}>
      {tour && <OnboardingOffer />}
      {tour?.step == null && (
        <ReminderStatus onSettings={() => navigation.navigate("Settings")} />
      )}
      <WeekCalendar
        selected={selectedDate}
        today={today}
        onSelect={setSelectedDate}
      />
      <HeaderProgress section="Tasks" />
      <LoadState loading={loading} error={error} retry={() => void reload()} />
      {showExample && <TourExampleTask />}
    </View>
  );

  return (
    <Screen top={false}>
      <TaskList
        tourSection="Tasks"
        collapseCompleted
        tourTaskId={tourTaskId}
        tasks={loading || error ? [] : planned}
        today={today}
        showDate={false}
        header={header}
        empty={
          !loading && !error && !showExample ? (
            <EmptyList
              icon="calendar"
              title="На этот день задач нет"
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
        tourTarget="task-add"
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
  header: { gap: 12 },
});
