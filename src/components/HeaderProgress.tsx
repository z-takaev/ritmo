import { useEffect, useMemo, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useReducedNavigationMotion } from "../navigation/motion";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { useHabits } from "../habits/HabitsProvider";
import { useCoins } from "../coins/CoinsProvider";
import { dayRewards } from "../coins/dayRewards";
import { useTaskDate } from "../navigation/TaskDateProvider";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function HeaderProgress({ section }: { section: "Habits" | "Tasks" }) {
  const tasks = useTasks();
  const habits = useHabits();
  const { selectedDate } = useTaskDate();
  const today = useToday();
  const coins = useCoins();
  const date = section === "Tasks" ? selectedDate : today;
  const progress = useMemo(
    () =>
      dayRewards(
        section,
        date,
        tasks.tasks,
        habits.habits,
        coins.rates,
        coins.history,
      ),
    [section, date, tasks.tasks, habits.habits, coins.rates, coins.history],
  );
  const source = section === "Habits" ? habits : tasks;
  if (
    coins.loading ||
    coins.error ||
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
        text: `Выполнено ${progress.percent}%, ${progress.completed} из ${progress.total}, получено монет ${progress.earned} из ${progress.available}`,
      }}
      style={styles.day}
    >
      <ProgressDisplay {...progress} />
    </View>
  );
}
function ProgressDisplay({
  percent,
  earned,
  available,
}: ReturnType<typeof dayRewards>) {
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

  const noun =
    available % 10 === 1 && available % 100 !== 11 ? "монеты" : "монет";
  return (
    <>
      <View style={styles.labels}>
        <Text style={[styles.summary, { color: colors.secondary }]}>
          Получено {earned.toLocaleString("ru-RU")} из{" "}
          {available.toLocaleString("ru-RU")} {noun}
        </Text>
        <Text
          style={[
            styles.summary,
            { color: colors.accentText, fontWeight: "600" },
          ]}
        >
          Выполнено {Math.round(displayedPercent)}%
        </Text>
      </View>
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
    </>
  );
}
const styles = StyleSheet.create({
  labels: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: 6,
  },
  day: {
    gap: 6,
    paddingHorizontal: 4,
    minHeight: 20,
  },
  summary: {
    fontSize: 13,
    lineHeight: 19,
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
  },
  track: { height: 5, borderRadius: 3 },
});
