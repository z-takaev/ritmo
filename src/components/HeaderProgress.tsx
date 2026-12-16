import { useEffect, useMemo, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useReducedNavigationMotion } from "../navigation/motion";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { useHabits } from "../habits/HabitsProvider";
import { isCompleted, isScheduled } from "../habits/model";
import { useTaskDate } from "../navigation/TaskDateProvider";
import { useTasks } from "../tasks/TasksProvider";
import { dayProgress } from "../tasks/model";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function HeaderProgress({ section }: { section: "Habits" | "Tasks" }) {
  const tasks = useTasks();
  const habits = useHabits();
  const { selectedDate } = useTaskDate();
  const today = useToday();
  const progress = useMemo(() => {
    if (section !== "Habits") return dayProgress(tasks.tasks, selectedDate);
    const planned = habits.habits.filter((habit) => isScheduled(habit, today));
    const completed = planned.filter((habit) =>
      isCompleted(habit, today),
    ).length;
    return {
      total: planned.length,
      completed,
      percent: planned.length
        ? Math.round((completed / planned.length) * 100)
        : 0,
    };
  }, [section, tasks.tasks, habits.habits, selectedDate, today]);
  const source = section === "Habits" ? habits : tasks;
  if (source.loading || source.error || !progress.total) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        section === "Habits"
          ? "Привычки на сегодня"
          : `Задачи за ${selectedDate}`
      }
      accessibilityValue={{
        min: 0,
        max: progress.total,
        now: progress.completed,
        text: `${progress.percent}%, ${progress.completed} из ${progress.total}`,
      }}
      style={styles.day}
    >
      <ProgressDisplay {...progress} />
    </View>
  );
}
function ProgressDisplay({
  percent,
  completed,
  total,
}: ReturnType<typeof dayProgress>) {
  const { colors } = useTheme();
  const reducedMotion = useReducedNavigationMotion();
  const focused = useIsFocused();
  const animatedPercent = useRef(new Animated.Value(percent)).current;
  const [displayedPercent, setDisplayedPercent] = useState(percent);

  useEffect(() => {
    const listener = animatedPercent.addListener(({ value }) =>
      setDisplayedPercent(value),
    );
    return () => animatedPercent.removeListener(listener);
  }, [animatedPercent]);

  useEffect(() => {
    animatedPercent.stopAnimation();
    if (reducedMotion || !focused) {
      animatedPercent.setValue(percent);
      return;
    }
    const transition = Animated.timing(animatedPercent, {
      toValue: percent,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    transition.start();
    return () => transition.stop();
  }, [animatedPercent, percent, reducedMotion, focused]);

  return (
    <>
      <Text style={[styles.summary, { color: colors.secondary }]}>
        Выполнено {completed} из {total}
      </Text>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View
          style={{
            width: `${displayedPercent}%`,
            height: 5,
            borderRadius: 3,
            backgroundColor: colors.accentText,
          }}
        />
      </View>
      <Text style={[styles.summary, { color: colors.secondary }]}>
        {Math.round(displayedPercent)}%
      </Text>
    </>
  );
}
const styles = StyleSheet.create({
  day: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 4,
    minHeight: 20,
  },
  summary: {
    fontSize: 13,
    lineHeight: 19,
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
  },
  track: { flex: 1, minWidth: 32, height: 5, borderRadius: 3 },
});
