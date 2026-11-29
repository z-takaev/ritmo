import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Button, Content, EmptyState, Screen, ui } from '../components/ui';
import { WeekCalendar } from '../components/WeekCalendar';
import { ActivityGrid } from '../habits/ActivityGrid';
import { HabitRow } from '../habits/HabitRow';
import { useHabits } from '../habits/HabitsProvider';
import { habitStats, scheduleFor, weekdays } from '../habits/model';
import type { RootStackParams } from '../navigation/types';
import { localDate } from '../tasks/dates';
import { useToday } from '../tasks/useToday';
import { useTheme } from '../theme/ThemeProvider';

export function HabitDetailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParams, 'HabitDetail'>) {
  const { colors } = useTheme();
  const { habits, busy, remove } = useHabits();
  const habit = habits.find((item) => item.id === route.params.habitId);
  const today = useToday();
  const [date, setDate] = useState(localDate);
  if (!habit)
    return (
      <Screen bottom>
        <Content>
          <EmptyState
            title="Привычка не найдена"
            description="Вернитесь к списку привычек."
          />
        </Content>
      </Screen>
    );
  const stats = habitStats(habit, today);
  const days = scheduleFor(habit, today);
  const confirmRemove = () =>
    Alert.alert(
      'Удалить привычку?',
      'Привычка исчезнет из списков. История монет сохранится.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () =>
            void remove(habit.id)
              .then(() => navigation.goBack())
              .catch(() =>
                Alert.alert('Ошибка', 'Не удалось удалить привычку.'),
              ),
        },
      ],
    );
  return (
    <Screen bottom>
      <Content>
        <Text
          accessibilityRole="header"
          style={[ui.title, { color: colors.text }]}
        >
          {habit.title}
        </Text>
        <Text style={[ui.body, { color: colors.secondary }]}>
          {weekdays
            .filter((day) => days.includes(day.value))
            .map((day) => day.label)
            .join(' · ')}
        </Text>
        <View
          style={[
            ui.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[ui.sectionTitle, { color: colors.text }]}>Серии</Text>
          <Text style={[ui.body, { color: colors.secondary }]}>
            Текущая серия: {stats.current}
          </Text>
          <Text style={[ui.body, { color: colors.secondary }]}>
            Лучшая серия: {stats.best}
          </Text>
        </View>
        <ActivityGrid habit={habit} today={today} />
        <WeekCalendar selected={date} today={today} onSelect={setDate} />
        <HabitRow
          habit={habit}
          date={date}
          today={today}
          onOpen={() => navigation.navigate('HabitForm', { habitId: habit.id })}
        />
        <Button
          label="Изменить привычку"
          disabled={busy}
          onPress={() =>
            navigation.navigate('HabitForm', { habitId: habit.id })
          }
        />
        <Button
          label="Удалить привычку"
          tone="danger"
          disabled={busy}
          onPress={confirmRemove}
        />
      </Content>
    </Screen>
  );
}
