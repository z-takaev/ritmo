import { useEffect, useMemo, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useReducedNavigationMotion } from "../navigation/motion";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useHabits } from "../habits/HabitsProvider";
import { isCompleted, isScheduled } from "../habits/model";
import { useTaskDate } from "../navigation/TaskDateProvider";
import { useTasks } from "../tasks/TasksProvider";
import { dayProgress } from "../tasks/model";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function HeaderProgress({ section }: { section: string }) {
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
  if (
    !["Tasks", "Habits"].includes(section) ||
    source.loading ||
    source.error ||
    !progress.total
  )
    return null;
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
      style={styles.container}
    >
      <ProgressRing percent={progress.percent} />
    </View>
  );
}
function ProgressRing({ percent }: { percent: number }) {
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

  const circumference = 2 * Math.PI * 19;
  return (
    <>
      <Svg width={44} height={44} viewBox="0 0 44 44" accessible={false}>
        <Circle
          cx={22}
          cy={22}
          r={19}
          fill="none"
          stroke={colors.border}
          strokeWidth={2.5}
        />
        <Circle
          cx={22}
          cy={22}
          r={19}
          fill="none"
          stroke={colors.accentText}
          strokeOpacity={0.75}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - displayedPercent / 100)}
          rotation={-90}
          origin="22, 22"
        />
      </Svg>
      <Text
        accessible={false}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.percent, { color: colors.secondary }]}
      >
        {Math.round(displayedPercent)}%
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  percent: {
    position: "absolute",
    maxWidth: 34,
    fontSize: 10,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
