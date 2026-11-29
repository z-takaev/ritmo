import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  formatDate,
  localDate,
  parseDate,
  shiftCalendarBlock,
  weekDates,
} from '../tasks/dates';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ui } from './ui';

export function chooseDate(value: string, onSelect: (date: string) => void) {
  DateTimePickerAndroid.open({
    value: parseDate(value),
    mode: 'date',
    onChange: (event, date) => {
      if (event.type === 'set' && date) onSelect(localDate(date));
    },
  });
}
export function WeekCalendar({
  selected,
  today,
  onSelect,
}: {
  selected: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.calendar}>
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Выбрать дату: ${formatDate(selected, { day: 'numeric', month: 'long', year: 'numeric' })}`}
          onPress={() => chooseDate(selected, onSelect)}
          style={styles.heading}
        >
          <Text
            numberOfLines={1}
            style={[ui.body, styles.headingText, { color: colors.text }]}
          >
            {formatDate(selected, { month: 'long', year: 'numeric' })}
          </Text>
        </Pressable>
        <Button
          label="Сегодня"
          tone="plain"
          style={styles.toolbarButton}
          onPress={() => onSelect(today)}
        />
        <Button
          label="‹"
          tone="plain"
          style={styles.arrow}
          accessibilityLabel="Предыдущая неделя"
          onPress={() => onSelect(shiftCalendarBlock(selected, -1))}
        />
        <Button
          label="›"
          tone="plain"
          style={styles.arrow}
          accessibilityLabel="Следующая неделя"
          onPress={() => onSelect(shiftCalendarBlock(selected, 1))}
        />
      </View>
      <View style={styles.days}>
        {weekDates(selected).map((date) => (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityLabel={formatDate(date, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
            accessibilityState={{ selected: date === selected }}
            onPress={() => onSelect(date)}
            style={({ pressed }) => [
              styles.day,
              {
                backgroundColor:
                  date === selected ? colors.accentSurface : 'transparent',
                borderColor:
                  date === selected ? colors.accentText : 'transparent',
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.weekday, { color: colors.secondary }]}
            >
              {formatDate(date, { weekday: 'short' })}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.number,
                { color: date === selected ? colors.accentText : colors.text },
              ]}
            >
              {parseDate(date).getDate()}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  calendar: { gap: 8, alignSelf: 'stretch', minWidth: 0 },
  toolbar: { flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  heading: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center' },
  headingText: { fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  toolbarButton: { paddingHorizontal: 8 },
  arrow: { minWidth: 48, paddingHorizontal: 8 },
  days: { flexDirection: 'row', alignItems: 'stretch', gap: 2 },
  day: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 64,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  weekday: { fontSize: 13 },
  number: { fontSize: 20, fontWeight: '600' },
});
