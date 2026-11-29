import { ReminderStatus } from "../reminders/ReminderStatus";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { FloatingAddButton } from "../components/FloatingAddButton";
import { EmptyState, LoadState, Screen, ui } from "../components/ui";
import { WeekCalendar } from "../components/WeekCalendar";
import type { RootStackParams } from "../navigation/types";
import { formatDate, localDate } from "../tasks/dates";
import { dayProgress } from "../tasks/model";
import { BalancePanel } from "../coins/BalancePanel";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";
import { radius } from "../theme/tokens";

export function TasksScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { colors } = useTheme();
  const today = useToday();
  const [selectedDate, setSelectedDate] = useState(localDate);
  const { tasks, loading, error, busy, reload } = useTasks();
  const planned = tasks.filter((task) => task.scheduledDate === selectedDate);
  const progress = dayProgress(tasks, selectedDate);
  const progressReady = !loading && !error;
  const disabled = busy || loading || !!error;

  const header = (
    <View style={styles.header}>
      <Text style={[ui.caption, { color: colors.secondary }]}>
        {formatDate(selectedDate, {
          weekday: "long",
          day: "numeric",
          month: "long",
        })}
      </Text>
      <BalancePanel onHistory={() => navigation.navigate("CoinHistory")} />
      <ReminderStatus onSettings={() => navigation.navigate("Settings")} />
      <WeekCalendar
        selected={selectedDate}
        today={today}
        onSelect={setSelectedDate}
      />
      <View style={ui.stack}>
        <View style={styles.heading}>
          <Text
            style={[
              ui.sectionTitle,
              styles.headingTitle,
              { color: colors.text },
            ]}
          >
            Прогресс дня
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            style={[ui.caption, { color: colors.secondary }]}
          >
            {progressReady
              ? `${progress.completed} из ${progress.total} · ${progress.percent}%`
              : "—"}
          </Text>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Выполнение задач за выбранный день"
          accessibilityValue={{
            min: 0,
            max: Math.max(1, progress.total),
            now: progressReady ? progress.completed : 0,
            text: progressReady ? `${progress.percent}%` : "Данные загружаются",
          }}
          style={[styles.track, { backgroundColor: colors.accentSurface }]}
        >
          <View
            style={[
              styles.fill,
              {
                width: `${progressReady ? progress.percent : 0}%`,
                backgroundColor: colors.accent,
              },
            ]}
          />
        </View>
      </View>
      <LoadState loading={loading} error={error} retry={() => void reload()} />
    </View>
  );

  return (
    <Screen top={false}>
      <TaskList
        key={selectedDate}
        tasks={loading || error ? [] : planned}
        today={today}
        header={header}
        empty={
          !loading && !error ? (
            <EmptyState
              title="На этот день задач нет"
              description="Нажмите «+», чтобы запланировать задачу, или выберите другую дату."
            />
          ) : (
            <View />
          )
        }
        onEdit={(id) => navigation.navigate("TaskForm", { taskId: id })}
      />
      <FloatingAddButton
        label="Создать задачу"
        disabled={disabled}
        onPress={() => navigation.navigate("TaskForm")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 16 },
  heading: { flexDirection: "row", alignItems: "center", gap: 12 },
  headingTitle: { flex: 1, minWidth: 0 },
  track: { height: 4, borderRadius: radius.sm, overflow: "hidden" },
  fill: { height: "100%", borderRadius: radius.sm },
});
