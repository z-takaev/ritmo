import { EmptyList } from "../components/EmptyList";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParams } from "../navigation/types";
import { useNotifications } from "../notifications/NotificationsProvider";
import type { AppNotification } from "../notifications/repository";
import { useTasks } from "../tasks/TasksProvider";
import { useHabits } from "../habits/HabitsProvider";
import { useGoals } from "../goals/GoalsProvider";
import { useTheme } from "../theme/ThemeProvider";
import { Screen, Button, LoadState, ui } from "../components/ui";
import { IconButton } from "../components/controls";
import { SwipeToDelete } from "../components/SwipeToDelete";
export function NotificationsScreen({
  navigation,
}: NativeStackScreenProps<RootStackParams, "Notifications">) {
  const { colors } = useTheme();
  const notifications = useNotifications();
  const { tasks } = useTasks();
  const { habits } = useHabits();
  const { goals } = useGoals();
  const focused = useIsFocused();
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const act = useCallback(async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await action();
      setActionError(null);
    } catch {
      setActionError("Не удалось сохранить изменение. Повторите попытку.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  const latest = useRef({ notifications, focused });
  latest.current = { notifications, focused };
  const visibleKeys = useRef<string[]>([]);
  useEffect(() => {
    if (focused && visibleKeys.current.length)
      void notifications
        .markRead(visibleKeys.current)
        .catch(() =>
          setActionError("Не удалось отметить уведомления просмотренными."),
        );
  }, [focused, notifications.markRead]);
  const onViewableItemsChanged = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: { isViewable: boolean; item: AppNotification }[];
    }) => {
      visibleKeys.current = viewableItems
        .filter((token) => token.isViewable)
        .map((token) => token.item.event_key);
      if (!latest.current.focused) return;
      const keys = viewableItems
        .filter((token) => token.isViewable && !token.item.read_at)
        .map((token) => token.item.event_key);
      if (keys.length)
        void latest.current.notifications
          .markRead(keys)
          .catch(() =>
            setActionError("Не удалось отметить уведомления просмотренными."),
          );
    },
  ).current;
  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 500,
  }).current;
  return (
    <Screen top={false} bottom>
      <View style={{ padding: 16, flex: 1, gap: 8 }}>
        {notifications.items.length > 0 && (
          <View style={{ alignItems: "flex-end" }}>
            <Button
              label="Очистить все"
              tone="plain"
              disabled={busy}
              onPress={() => void act(() => notifications.remove())}
            />
          </View>
        )}
        <LoadState
          loading={false}
          error={actionError ?? notifications.error}
          retry={() =>
            void act(async () => {
              await notifications.reload();
              await notifications.markRead(visibleKeys.current);
            })
          }
        />
        <FlatList
          data={notifications.items}
          keyExtractor={(item) => item.event_key}
          extraData={busy}
          initialNumToRender={12}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          ListEmptyComponent={
            !notifications.error && !actionError ? (
              <EmptyList icon="bell" title="Уведомлений пока нет" />
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const available =
              item.entity_type === "task"
                ? tasks.some((task) => task.id === item.entity_id)
                : item.entity_type === "habit"
                  ? habits.some((habit) => habit.id === item.entity_id)
                  : goals.some((goal) => goal.id === item.entity_id);
            return (
              <SwipeToDelete
                label={item.title}
                disabled={busy}
                actionIcon="close-outline"
                deleteOnSwipe
                joined
                isFirst={index === 0}
                isLast={index === notifications.items.length - 1}
                onDelete={() =>
                  void act(() => notifications.remove(item.event_key))
                }
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingLeft: 12,
                    borderBottomWidth:
                      index === notifications.items.length - 1
                        ? 0
                        : StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                    borderLeftWidth: 2,
                    borderLeftColor: item.read_at
                      ? "transparent"
                      : colors.accentText,
                  }}
                >
                  <Pressable
                    accessibilityRole={available ? "button" : "text"}
                    accessibilityLabel={`${item.read_at ? "" : "Новое. "}${item.title}. ${item.message}${available ? "" : ". Объект недоступен"}`}
                    disabled={!available}
                    style={{ flex: 1, gap: 4, paddingVertical: 12 }}
                    onPress={() => {
                      void notifications
                        .markRead([item.event_key])
                        .catch(() =>
                          setActionError(
                            "Не удалось отметить уведомление просмотренным.",
                          ),
                        );
                      if (item.entity_type === "task")
                        navigation.navigate("TaskForm", {
                          taskId: item.entity_id,
                        });
                      else if (item.entity_type === "habit")
                        navigation.navigate("HabitDetail", {
                          habitId: item.entity_id,
                        });
                      else
                        navigation.navigate("GoalForm", {
                          goalId: item.entity_id,
                        });
                    }}
                  >
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: 14,
                        fontWeight: item.read_at ? "500" : "700",
                      }}
                    >
                      {item.title}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={[ui.body, { color: colors.text }]}
                    >
                      {item.message}
                    </Text>
                    <Text style={[ui.caption, { color: colors.secondary }]}>
                      {new Date(item.created_at).toLocaleString("ru-RU", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {available ? "" : " · Объект недоступен"}
                    </Text>
                  </Pressable>
                  <IconButton
                    icon="close"
                    label={`Удалить уведомление: ${item.message}`}
                    tone="plain"
                    disabled={busy}
                    onPress={() =>
                      void act(() => notifications.remove(item.event_key))
                    }
                  />
                </View>
              </SwipeToDelete>
            );
          }}
        />
      </View>
    </Screen>
  );
}
