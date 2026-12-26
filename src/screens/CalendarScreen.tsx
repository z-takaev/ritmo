import { EmptyList } from "../components/EmptyList";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useReducedNavigationMotion } from "../navigation/motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useCoins } from "../coins/CoinsProvider";
import { ListDisclosure } from "../components/controls";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { TaskMonthCalendar } from "../components/TaskMonthCalendar";
import { LoadState, Screen, ui } from "../components/ui";
import { usePullToRefresh } from "../components/usePullToRefresh";
import type { RootStackParams } from "../navigation/types";
import { useProjects } from "../projects/ProjectsProvider";
import { calendarTaskCount, calendarTasksByDate } from "../tasks/calendar";
import { formatDate, localDate } from "../tasks/dates";
import { TaskRow } from "../tasks/TaskRow";
import type { Task } from "../tasks/model";
import { useTasks } from "../tasks/TasksProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

export function CalendarScreen() {
  return <CalendarContent />;
}
export function CalendarContent({
  previewDate,
  previewList = false,
}: {
  previewDate?: string;
  previewList?: boolean;
}) {
  const listRef = useRef<FlatList<Task>>(null);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { colors } = useTheme();
  const today = useToday();
  const [selected, setSelectedDate] = useState(localDate);
  const selectedDate = previewDate ?? selected;
  const reducedMotion = useReducedNavigationMotion();
  const headingOffset = useRef(0);
  const [selection, setSelection] = useState<{ animated: boolean } | null>(
    null,
  );
  useEffect(() => {
    if (!selection && !previewDate) return;
    const frame = requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({
        offset: selection || previewList ? headingOffset.current : 0,
        animated: selection?.animated ?? (previewList && !reducedMotion),
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [selection, previewDate, previewList, reducedMotion]);
  const [availableHeight, setAvailableHeight] = useState(0);
  const compact = availableHeight > 0 && availableHeight < 650;
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const showCompleted = expandedDate === selectedDate;
  const tasks = useTasks();
  const projects = useProjects();
  const coins = useCoins();
  const { loadMonth } = tasks;
  const month = selectedDate.slice(0, 7);
  useFocusEffect(
    useCallback(() => loadMonth?.(month + "-01"), [month, loadMonth]),
  );
  const tasksByDate = useMemo(
    () => calendarTasksByDate(tasks.tasks),
    [tasks.tasks],
  );
  const planned = tasksByDate.get(selectedDate) ?? [];
  const active = planned.filter((task) => !task.completedAt);
  const completed = planned.filter((task) => task.completedAt);
  const loading = tasks.loading || projects.loading;
  const error = tasks.error || projects.error;
  const disabled = tasks.busy || loading || !!error;
  const visible =
    loading || error ? [] : [...active, ...(showCompleted ? completed : [])];
  const reload = async () => {
    await Promise.all([tasks.reload(), projects.reload(), coins.reload()]);
  };
  const refreshControl = usePullToRefresh(reload, tasks.busy);
  const add = (voice = false) =>
    navigation.navigate("TaskForm", {
      initialDate: selectedDate,
      startDictation: voice,
    });
  const disclosure =
    completed.length > 0 && !loading && !error ? (
      <ListDisclosure
        label={`Выполненные · ${completed.length}`}
        expanded={showCompleted}
        onPress={() => setExpandedDate(showCompleted ? null : selectedDate)}
      />
    ) : null;

  return (
    <Screen top={false}>
      <View
        style={styles.viewport}
        onLayout={({ nativeEvent }) =>
          setAvailableHeight(Math.floor(nativeEvent.layout.height))
        }
      >
        <View style={[styles.viewport, compact && { marginBottom: 72 }]}>
          <FlatList
            ref={listRef}
            scrollEnabled={!previewDate}
            data={visible}
            keyExtractor={(task) => String(task.id)}
            initialNumToRender={12}
            maxToRenderPerBatch={8}
            windowSize={7}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
            ListHeaderComponent={
              <View style={styles.header}>
                <TaskMonthCalendar
                  availableHeight={Math.max(1, availableHeight - 76)}
                  selected={selectedDate}
                  today={today}
                  tasksByDate={loading || error ? new Map() : tasksByDate}
                  projects={projects.projects}
                  onChangeMonth={setSelectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    setSelection({ animated: !reducedMotion });
                  }}
                />
                <LoadState
                  loading={loading}
                  error={error}
                  retry={() => void reload()}
                />
                <View
                  onLayout={({ nativeEvent }) => {
                    headingOffset.current = nativeEvent.layout.y;
                  }}
                  style={[
                    styles.dateHeading,
                    !compact && { paddingRight: 64, minHeight: 64 },
                  ]}
                >
                  <Text
                    accessibilityRole="header"
                    style={[
                      ui.sectionTitle,
                      styles.dateTitle,
                      { color: colors.text },
                    ]}
                  >
                    {formatDate(selectedDate, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      ...(selectedDate.slice(0, 4) !== today.slice(0, 4)
                        ? { year: "numeric" }
                        : {}),
                    }).replace(/^./, (letter) =>
                      letter.toLocaleUpperCase("ru-RU"),
                    )}
                  </Text>
                  {!loading && !error && planned.length > 0 && (
                    <Text style={[ui.caption, { color: colors.secondary }]}>
                      {calendarTaskCount(planned.length)}
                    </Text>
                  )}
                </View>
              </View>
            }
            renderItem={({ item, index }) => (
              <View>
                {showCompleted && index === active.length && disclosure}
                <TaskRow
                  task={item}
                  today={today}
                  showDate={false}
                  interactionDisabled={disabled}
                  isFirst={index === 0 || index === active.length}
                  isLast={
                    index === visible.length - 1 || index === active.length - 1
                  }
                  onEdit={() =>
                    navigation.navigate("TaskForm", { taskId: item.id })
                  }
                />
              </View>
            )}
            ListEmptyComponent={
              !loading && !error && !planned.length ? (
                <EmptyList
                  taskList
                  icon="calendar"
                  title="На этот день задач нет"
                />
              ) : undefined
            }
            ListFooterComponent={
              !showCompleted ? (disclosure ?? undefined) : undefined
            }
          />
        </View>
        <FloatingAddButton
          label="Добавить задачу на выбранную дату"
          disabled={disabled}
          onPress={() => add()}
          onVoicePress={() => add(true)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, minHeight: 0 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 96,
  },
  header: { gap: 12, marginBottom: 12 },
  dateHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  dateTitle: { fontSize: 16, flexShrink: 1 },
});
