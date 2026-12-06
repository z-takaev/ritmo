import { OrbitEmptyState } from "../components/OrbitEmptyState";
import { ReminderStatus } from "../reminders/ReminderStatus";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { FloatingAddButton } from "../components/FloatingAddButton";
import { LoadState, Screen, ui } from "../components/ui";
import { WeekCalendar } from "../components/WeekCalendar";
import type { RootStackParams } from "../navigation/types";
import { localDate } from "../tasks/dates";
import { dayProgress } from "../tasks/model";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";
import { useReducedNavigationMotion } from "../navigation/motion";
import { radius } from "../theme/tokens";

export function TasksScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { colors } = useTheme();
  const today = useToday();
  const [selectedDate, setSelectedDate] = useState(localDate);
  const { tasks, loading, error, busy, reload } = useTasks();
  const planned = useMemo(
    () => tasks.filter((task) => task.scheduledDate === selectedDate),
    [tasks, selectedDate],
  );
  const progress = useMemo(
    () => dayProgress(planned, selectedDate),
    [planned, selectedDate],
  );
  const progressReady = !loading && !error;
  const disabled = busy || loading || !!error;
  const reducedMotion = useReducedNavigationMotion();
  const fill = useRef(new Animated.Value(0)).current;
  const percent = progressReady ? progress.percent : 0;
  useEffect(() => {
    const animation = Animated.timing(fill, {
      toValue: percent,
      duration: reducedMotion ? 0 : 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [fill, percent, reducedMotion]);

  const header = (
    <View style={styles.header}>
      <ReminderStatus onSettings={() => navigation.navigate("Settings")} />
      <WeekCalendar
        selected={selectedDate}
        today={today}
        onSelect={setSelectedDate}
      />
      {progressReady && progress.total > 0 && (
        <View style={{ gap: 8 }}>
          <View style={styles.heading}>
            <Text
              style={[
                ui.caption,
                styles.headingTitle,
                { color: colors.secondary },
              ]}
            >
              Прогресс дня
            </Text>
            <Text
              accessibilityLiveRegion="polite"
              style={[ui.caption, { color: colors.secondary }]}
            >
              {progressReady
                ? `${progress.completed} из ${progress.total}`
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
              text: progressReady
                ? `${progress.percent}%`
                : "Данные загружаются",
            }}
            style={[styles.track, { backgroundColor: colors.accentSurface }]}
          >
            <Animated.View
              style={[
                styles.fill,
                {
                  width: fill.interpolate({
                    inputRange: [0, 100],
                    outputRange: ["0%", "100%"],
                  }),
                  backgroundColor: colors.accent,
                },
              ]}
            />
          </View>
        </View>
      )}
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
            <OrbitEmptyState
              title="На этот день задач нет"
              description="Добавь задачу или выбери другую дату."
              label="Создать задачу"
              disabled={disabled}
              onPress={() =>
                navigation.navigate("TaskForm", { initialDate: selectedDate })
              }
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
        onPress={() =>
          navigation.navigate("TaskForm", { initialDate: selectedDate })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 16 },
  heading: { flexDirection: "row", alignItems: "center", gap: 12 },
  headingTitle: { flex: 1, minWidth: 0 },
  track: { height: 3, borderRadius: radius.sm, overflow: "hidden" },
  fill: { height: "100%", borderRadius: radius.sm },
});
