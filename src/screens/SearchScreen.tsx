import { compactSeries } from "../tasks/model";
import { useToday } from "../tasks/useToday";
import { EmptyList } from "../components/EmptyList";
import { useDeferredValue, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParams } from "../navigation/types";
import { useTasks } from "../tasks/TasksProvider";
import { useHabits } from "../habits/HabitsProvider";
import { useGoals } from "../goals/GoalsProvider";
import { useProjects } from "../projects/ProjectsProvider";
import { useTheme } from "../theme/ThemeProvider";
import { TextField } from "../components/controls";
import { Screen, ui, groupCorners } from "../components/ui";
import { AppIcon, type AppIconName } from "../components/AppIcon";
import {
  createSearchIndex,
  searchIndex,
  type SearchKind,
} from "../search/model";
const icons: Record<SearchKind, AppIconName> = {
  task: "check",
  habit: "habits",
  goal: "goals",
  project: "projects",
};
export function SearchScreen({
  navigation,
}: NativeStackScreenProps<RootStackParams, "Search">) {
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const today = useToday();
  const { tasks, error: taskError } = useTasks();
  const { habits, error: habitError } = useHabits();
  const { goals, error: goalError } = useGoals();
  const { projects, error: projectError } = useProjects();
  const index = useMemo(
    () =>
      createSearchIndex(compactSeries(tasks, today), habits, goals, projects),
    [tasks, habits, goals, projects, today],
  );
  const results = useMemo(
    () => searchIndex(deferredQuery, index),
    [deferredQuery, index],
  );
  return (
    <Screen top={false} bottom>
      <View style={{ padding: 16, gap: 12, flex: 1 }}>
        <TextField
          accessibilityLabel="Поиск по приложению"
          placeholder="Найти в Ritmo"
          value={query}
          onChangeText={setQuery}
          autoFocus
          returnKeyType="search"
          autoCorrect={false}
        />
        {(taskError || habitError || goalError || projectError) && (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            Часть данных недоступна. Откройте нужный раздел и повторите
            загрузку.
          </Text>
        )}
        <FlatList
          data={results}
          keyExtractor={(item) => `${item.kind}:${item.id}`}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={12}
          ListEmptyComponent={
            !(taskError || habitError || goalError || projectError) ? (
              <EmptyList
                icon="search"
                title={query.trim() ? "Ничего не найдено" : "Поиск в Ritmo"}
                description={
                  query.trim()
                    ? "Попробуйте другое название"
                    : "Ищите задачи, привычки, цели и проекты по названию"
                }
              />
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.title}. ${item.detail}`}
              onPress={() => {
                switch (item.kind) {
                  case "task":
                    navigation.navigate("TaskForm", { taskId: item.id });
                    break;
                  case "habit":
                    navigation.navigate("HabitDetail", { habitId: item.id });
                    break;
                  case "goal":
                    navigation.navigate("GoalForm", { goalId: item.id });
                    break;
                  case "project":
                    navigation.navigate("ProjectDetail", {
                      projectId: item.id,
                    });
                    break;
                }
              }}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 12,
                minHeight: 64,
                ...groupCorners(index === 0, index === results.length - 1),
                borderBottomWidth:
                  index === results.length - 1 ? 0 : StyleSheet.hairlineWidth,
                borderColor: colors.border,
                backgroundColor: pressed
                  ? colors.accentSurface
                  : colors.surface,
              })}
            >
              <AppIcon
                name={icons[item.kind]}
                size={20}
                color={colors.accentText}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  numberOfLines={2}
                  style={[ui.body, { color: colors.text }]}
                >
                  {item.title}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[ui.caption, { color: colors.secondary }]}
                >
                  {item.detail}
                </Text>
              </View>
              <AppIcon name="next" size={16} color={colors.secondary} />
            </Pressable>
          )}
        />
      </View>
    </Screen>
  );
}
