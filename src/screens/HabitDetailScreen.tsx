import { EmptyList } from "../components/EmptyList";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { Alert, Text, View } from "react-native";

import { IconButton, Section } from "../components/controls";
import { Content, Screen, ui } from "../components/ui";
import { WeekCalendar } from "../components/WeekCalendar";
import { ActivityGrid } from "../habits/ActivityGrid";
import { HabitCompletionControl } from "../habits/HabitRow";
import { useHabits } from "../habits/HabitsProvider";
import { habitStats, scheduleFor, weekdays } from "../habits/model";
import type { RootStackParams } from "../navigation/types";
import { formatDate, localDate } from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function HabitDetailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParams, "HabitDetail">) {
  const { colors } = useTheme();
  const { habits, busy, remove } = useHabits();
  const habit = habits.find((item) => item.id === route.params.habitId);
  const today = useToday();
  const [date, setDate] = useState(localDate);
  const stats = useMemo(
    () => (habit ? habitStats(habit, today) : null),
    [habit, today],
  );
  if (!habit || !stats)
    return (
      <Screen bottom>
        <Content>
          <EmptyList
            icon="habits"
            title="Привычка не найдена"
            description="Вернитесь к списку привычек."
          />
        </Content>
      </Screen>
    );
  const start = habit.schedules[0].effectiveFrom;
  const days = scheduleFor(habit, start > today ? start : today);
  const deleteHabit = () => {
    if (!busy)
      void remove(habit.id)
        .then(() => navigation.goBack())
        .catch(() => Alert.alert("Ошибка", "Не удалось удалить привычку."));
  };
  return (
    <Screen bottom>
      <Content>
        <View style={[ui.row, { flexWrap: "nowrap" }]}>
          <Text
            accessibilityRole="header"
            style={[ui.title, { color: colors.text, flex: 1 }]}
          >
            {habit.title}
          </Text>
          <View style={ui.iconActions}>
            <IconButton
              icon="edit"
              label="Изменить привычку"
              disabled={busy}
              onPress={() =>
                navigation.navigate("HabitForm", { habitId: habit.id })
              }
            />
            <IconButton
              icon="trash"
              label="Удалить привычку"
              tone="danger"
              disabled={busy}
              onPress={deleteHabit}
            />
          </View>
        </View>
        <Text style={[ui.body, { color: colors.secondary }]}>
          {start > today && `С ${formatDate(start)} · `}
          {weekdays
            .filter((day) => days.includes(day.value))
            .map((day) => day.label)
            .join(" · ")}
        </Text>
        <Section title="Серии">
          <View style={[ui.row, { justifyContent: "space-between" }]}>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Сейчас: {stats.current}
            </Text>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Рекорд: {stats.best}
            </Text>
          </View>
        </Section>
        <ActivityGrid habit={habit} today={today} />
        <WeekCalendar selected={date} today={today} onSelect={setDate} />
        <View style={[ui.row, { justifyContent: "space-between" }]}>
          <Text style={[ui.caption, { color: colors.secondary, flex: 1 }]}>
            Выполнение за выбранный день
          </Text>
          <HabitCompletionControl habit={habit} date={date} today={today} />
        </View>
      </Content>
    </Screen>
  );
}
