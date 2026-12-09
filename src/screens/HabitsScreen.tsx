import { SectionHint } from "../onboarding/SectionHint";
import { OrbitEmptyState } from "../components/OrbitEmptyState";
import { useCoins } from "../coins/CoinsProvider";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { FloatingAddButton } from "../components/FloatingAddButton";
import { AppIcon } from "../components/AppIcon";
import { ReorderableCollection } from "../components/ReorderableCollection";
import { LoadState, Screen, ui } from "../components/ui";
import { HabitRow } from "../habits/HabitRow";
import { useHabits } from "../habits/HabitsProvider";
import { isScheduled, type Habit } from "../habits/model";
import type { RootStackParams } from "../navigation/types";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

type HabitGroup = "today" | "other";
type HabitListItem =
  | { kind: "heading"; id: number; group: HabitGroup }
  | { kind: "habit"; id: number; group: HabitGroup; habit: Habit };
const reorderGroup = (item: HabitListItem) =>
  item.kind === "habit" ? item.group : null;

export function HabitsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { habits, loading, error, busy, reload, reorder } = useHabits();
  const coins = useCoins();
  const today = useToday();
  const { colors } = useTheme();
  const [otherExpanded, setOtherExpanded] = useState(false);
  const groups = useMemo(() => {
    const planned: Habit[] = [];
    const other: Habit[] = [];
    for (const habit of habits) {
      (isScheduled(habit, today) ? planned : other).push(habit);
    }
    return { planned, other };
  }, [habits, today]);
  const items = useMemo<HabitListItem[]>(() => {
    if (!habits.length || loading || error) return [];
    const rows: HabitListItem[] = [
      { kind: "heading", id: -1, group: "today" },
      ...groups.planned.map((habit): HabitListItem => ({
        kind: "habit",
        id: habit.id,
        group: "today",
        habit,
      })),
    ];
    if (groups.other.length) {
      rows.push({ kind: "heading", id: -2, group: "other" });
      if (otherExpanded)
        rows.push(
          ...groups.other.map((habit): HabitListItem => ({
            kind: "habit",
            id: habit.id,
            group: "other",
            habit,
          })),
        );
    }
    return rows;
  }, [habits.length, loading, error, groups, otherExpanded]);
  return (
    <Screen top={false}>
      <ReorderableCollection<HabitListItem>
        onRefresh={async () => {
          await Promise.all([reload(), coins.reload()]);
        }}
        items={items}
        busy={busy}
        onReorder={reorder}
        reorderGroup={reorderGroup}
        header={
          <View style={{ gap: 16 }}>
            <SectionHint section="Habits" />
            <LoadState
              loading={loading}
              error={error}
              retry={() => void reload()}
            />
          </View>
        }
        empty={
          !loading && !error ? (
            <OrbitEmptyState
              title="Маленький шаг, каждый день"
              description="Создай свою первую привычку."
              label="Создать привычку"
              disabled={busy || loading || !!error}
              onPress={() => navigation.navigate("HabitForm")}
            />
          ) : (
            <View />
          )
        }
        renderRow={(item, controls) => {
          if (item.kind === "heading") {
            if (item.group === "today")
              return (
                <View style={styles.todayHeading}>
                  <Text
                    accessibilityRole="header"
                    style={[ui.sectionTitle, { color: colors.text }]}
                  >
                    На сегодня
                  </Text>
                  {!groups.planned.length && (
                    <Text style={[ui.body, { color: colors.secondary }]}>
                      На сегодня привычек нет.
                    </Text>
                  )}
                </View>
              );
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="В другие дни"
                accessibilityHint={
                  otherExpanded
                    ? "Скрывает привычки других дней"
                    : "Показывает привычки других дней"
                }
                accessibilityState={{
                  expanded: otherExpanded,
                  disabled: controls.disabled,
                }}
                disabled={controls.disabled}
                onPress={() => setOtherExpanded((expanded) => !expanded)}
                style={({ pressed }) => [
                  styles.otherHeading,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Text
                  style={[
                    ui.sectionTitle,
                    styles.headingText,
                    { color: colors.secondary },
                  ]}
                >
                  В другие дни
                </Text>
                <AppIcon
                  name={otherExpanded ? "collapse" : "expand"}
                  size={20}
                  color={colors.secondary}
                />
              </Pressable>
            );
          }
          const habit = item.habit;
          return (
            <HabitRow
              habit={habit}
              date={today}
              today={today}
              isFirst={controls.isFirst}
              isLast={controls.isLast}
              interactionDisabled={controls.disabled}
              canMoveUp={controls.canMoveUp}
              canMoveDown={controls.canMoveDown}
              onMove={controls.onMove}
              onOpen={() =>
                navigation.navigate("HabitDetail", { habitId: habit.id })
              }
            />
          );
        }}
      />
      <FloatingAddButton
        onVoicePress={() =>
          navigation.navigate("HabitForm", { startDictation: true })
        }
        label="Создать привычку"
        disabled={busy || loading || !!error}
        onPress={() => {
          navigation.navigate("HabitForm");
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  todayHeading: { gap: 12, paddingBottom: 12 },
  otherHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    paddingVertical: 12,
    marginTop: 16,
  },
  headingText: { flex: 1 },
});
