import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  Button,
  Content,
  EmptyState,
  LoadState,
  Screen,
  ui,
} from "../components/ui";
import { ActivityChart } from "../statistics/ActivityChart";
import {
  calculateStatistics,
  periodFor,
  shiftPeriod,
  type PeriodKind,
} from "../statistics/model";
import { useStatistics } from "../statistics/useStatistics";
import { formatDate } from "../tasks/dates";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function ProfileScreen() {
  const today = useToday();
  const { colors } = useTheme();
  const { snapshot, loading, error, reload } = useStatistics(today);
  const [kind, setKind] = useState<PeriodKind>("week");
  const [selected, setSelected] = useState<string | null>(null);
  const period = periodFor(selected ?? today, kind);
  const stats = useMemo(
    () => calculateStatistics(snapshot, period, today),
    [snapshot, period.from, period.to, today],
  );
  const panel = { backgroundColor: colors.surface, borderColor: colors.border };
  const caption = [ui.caption, { color: colors.secondary }];
  return (
    <Screen top={false}>
      <Content onRefresh={reload}>
        <View style={ui.row}>
          {(["week", "month"] as const).map((value) => (
            <Button
              key={value}
              label={value === "week" ? "Неделя" : "Месяц"}
              selected={kind === value}
              onPress={() => {
                setKind(value);
                setSelected(null);
              }}
            />
          ))}
        </View>
        <View style={ui.row}>
          <Button
            label="‹"
            accessibilityLabel="Предыдущий период"
            onPress={() =>
              setSelected(shiftPeriod(selected ?? today, kind, -1))
            }
          />
          <Text
            style={[
              ui.caption,
              { flex: 1, color: colors.text, textAlign: "center" },
            ]}
          >
            {formatDate(period.from, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}{" "}
            —{" "}
            {formatDate(period.to, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </Text>
          <Button
            label="›"
            accessibilityLabel="Следующий период"
            disabled={period.to >= today}
            onPress={() => setSelected(shiftPeriod(selected ?? today, kind, 1))}
          />
          {selected !== null && (
            <Button
              label="Текущий"
              tone="plain"
              onPress={() => setSelected(null)}
            />
          )}
        </View>
        <LoadState
          loading={loading}
          error={error}
          retry={() => void reload()}
        />
        {!loading && !error && (
          <>
            <View style={[ui.panel, panel]}>
              <Text
                accessibilityRole="header"
                style={[ui.sectionTitle, { color: colors.text }]}
              >
                Активность
              </Text>
              <Text style={caption}>
                Задачи: {stats.taskCompletions} · Привычки: {stats.doneHabits} ·
                Активных дней: {stats.activeDays}
              </Text>
              <ActivityChart days={stats.days} today={today} />
              <Text style={caption}>
                Задачи — по дню завершения, привычки — по дате отметки.
              </Text>
            </View>
            <View style={[ui.panel, panel]}>
              <Text
                accessibilityRole="header"
                style={[ui.sectionTitle, { color: colors.text }]}
              >
                Заработано монет
              </Text>
              <Text style={[ui.title, { color: colors.accentText }]}>
                {stats.earned.toLocaleString("ru-RU")}
              </Text>
              <Text style={caption}>
                Начисления минус отмены за период. Покупки не вычитаются.
              </Text>
            </View>
            <View style={{ gap: 12 }}>
              <Text
                accessibilityRole="header"
                style={[ui.sectionTitle, { color: colors.text }]}
              >
                Серии привычек на сегодня
              </Text>
              {!stats.streaks.length && (
                <EmptyState
                  title="Пока нет привычек"
                  description="Добавьте привычку, чтобы отслеживать серии."
                />
              )}
              {stats.streaks.map((habit) => (
                <View
                  key={habit.id}
                  style={{
                    borderBottomWidth: 1,
                    borderColor: colors.border,
                    paddingVertical: 8,
                    gap: 4,
                  }}
                >
                  <Text style={[ui.body, { color: colors.text }]}>
                    {habit.title}
                  </Text>
                  <Text style={caption}>
                    Текущая: {habit.current} · Лучшая: {habit.best}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </Content>
    </Screen>
  );
}
