import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Switch } from "react-native";
import { useReminders } from "../reminders/RemindersProvider";
import { reminderTimestamp } from "../reminders/model";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { BottomSheet } from "../components/BottomSheet";
import { Button, ui } from "../components/ui";
import { chooseDate } from "../components/WeekCalendar";
import type { RootStackParams } from "../navigation/types";
import { formatDate, localDate } from "../tasks/dates";
import { DifficultyBadge } from "../tasks/DifficultyBadge";
import { DifficultyPicker } from "../tasks/DifficultyPicker";
import {
  createTaskDraft,
  difficultyLabels,
  type Difficulty,
} from "../tasks/model";
import { useTasks } from "../tasks/TasksProvider";
import { useTheme } from "../theme/ThemeProvider";

export function TaskFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "TaskForm">) {
  const { colors } = useTheme();
  const reminders = useReminders();
  const [permissionBusy, setPermissionBusy] = useState(false);
  const {
    tasks,
    create,
    update,
    remove,
    busy,
    loading,
    error: loadError,
  } = useTasks();
  const id = route.params?.taskId;
  const task = tasks.find((item) => item.id === id);
  const initial = createTaskDraft(task);
  const [title, setTitle] = useState(initial.title);
  const [date, setDate] = useState(initial.scheduledDate);
  const [difficulty, setDifficulty] = useState<Difficulty>(initial.difficulty);
  const [reward, setReward] = useState(
    task?.rewardOverride == null ? "" : String(task.rewardOverride),
  );
  const [reminderTime, setReminderTime] = useState<string | null>(
    task?.reminderTime ?? null,
  );
  const [showDifficulty, setShowDifficulty] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const saveLocked = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = id !== undefined && !task;
  const disabled =
    saving || permissionBusy || busy || loading || !!loadError || missing;
  const save = async () => {
    if (disabled || saveLocked.current) return;
    saveLocked.current = true;
    setSaving(true);
    setError(null);
    try {
      if (reward.trim() && !/^\d+$/.test(reward.trim()))
        throw new Error("Награда должна быть целым неотрицательным числом.");
      if (
        reminderTime &&
        !task?.completedAt &&
        (reminderTime !== task?.reminderTime ||
          date !== task?.scheduledDate ||
          id === undefined)
      ) {
        if (!date || reminderTimestamp(date, reminderTime) <= Date.now())
          throw new Error("Выберите будущую дату и время напоминания.");
        await reminders.requestPermission();
      }
      const input = {
        reminderTime,
        rewardOverride: reward.trim() ? Number(reward.trim()) : null,
        title,
        description: task?.description ?? "",
        scheduledDate: date,
        difficulty,
      };
      if (id !== undefined) await update(id, input);
      else await create(input);
      navigation.goBack();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Не удалось сохранить задачу.",
      );
    } finally {
      saveLocked.current = false;
      setSaving(false);
    }
  };
  const confirmDelete = () =>
    Alert.alert("Удалить задачу?", `«${task?.title}» будет удалена.`, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: () => {
          if (id !== undefined)
            void remove(id)
              .then(() => navigation.goBack())
              .catch(() => setError("Не удалось удалить задачу."));
        },
      },
    ]);

  return (
    <BottomSheet
      title={id === undefined ? "Новая задача" : "Изменить задачу"}
      onClose={() => navigation.goBack()}
      disabled={busy || saving || permissionBusy}
      expanded={showOptions}
      onToggle={() => {
        setShowOptions(!showOptions);
        setShowDifficulty(false);
      }}
    >
      {missing ? (
        <Text style={[ui.body, { color: colors.danger }]}>
          Задача не найдена.
        </Text>
      ) : (
        <>
          <TextInput
            autoFocus={id === undefined}
            accessibilityLabel="Название задачи, обязательное поле"
            value={title}
            onChangeText={setTitle}
            editable={!disabled}
            autoCapitalize="sentences"
            placeholder="Что нужно сделать?"
            placeholderTextColor={colors.secondary}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (title.trim()) void save();
            }}
            style={[
              styles.titleInput,
              { color: colors.text, borderColor: colors.border },
            ]}
          />
          <View style={styles.fields}>
            <View
              style={[
                styles.dateGroup,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Дата задачи: ${date ? formatDate(date) : "без даты"}. Изменить`}
                disabled={disabled}
                onPress={() => chooseDate(date ?? localDate(), setDate)}
                style={styles.dateButton}
              >
                <AppIcon name="today" size={18} color={colors.accentText} />
                <Text style={[styles.chipText, { color: colors.text }]}>
                  {date === localDate()
                    ? "Сегодня"
                    : date
                      ? formatDate(date, { day: "numeric", month: "short" })
                      : "Без даты"}
                </Text>
              </Pressable>
              {date && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Убрать дату"
                  disabled={disabled}
                  onPress={() => {
                    setDate(null);
                    setReminderTime(null);
                  }}
                  style={styles.clearDate}
                >
                  <AppIcon name="close" size={14} color={colors.secondary} />
                </Pressable>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Сложность: ${difficultyLabels[difficulty]}. Изменить`}
              accessibilityState={{ expanded: showDifficulty, disabled }}
              disabled={disabled}
              onPress={() => {
                setShowDifficulty(!showDifficulty);
                setShowOptions(false);
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <View importantForAccessibility="no-hide-descendants">
                <DifficultyBadge difficulty={difficulty} labelSize={14} />
              </View>
            </Pressable>
          </View>
          {showDifficulty && (
            <DifficultyPicker
              value={difficulty}
              disabled={disabled}
              onChange={(value) => {
                setDifficulty(value);
                setShowDifficulty(false);
              }}
            />
          )}
          <View style={[ui.row, { justifyContent: "space-between" }]}>
            <Text style={[ui.caption, { color: colors.text }]}>
              Напомнить о задаче
            </Text>
            <Switch
              accessibilityLabel="Напомнить о задаче"
              value={reminderTime !== null}
              disabled={disabled || !!task?.completedAt || !date}
              onValueChange={(enabled) => {
                if (!enabled) {
                  setReminderTime(null);
                  return;
                }
                setPermissionBusy(true);
                void reminders
                  .requestPermission()
                  .then(() => {
                    const next = new Date(Date.now() + 60 * 60 * 1000);
                    setReminderTime(
                      `${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`,
                    );
                  })
                  .catch((error: unknown) =>
                    setError(
                      error instanceof Error
                        ? error.message
                        : "Не удалось включить напоминание.",
                    ),
                  )
                  .finally(() => setPermissionBusy(false));
              }}
            />
          </View>
          {reminderTime && (
            <Button
              label={`Время: ${reminderTime}`}
              accessibilityLabel={`Время напоминания: ${reminderTime}. Изменить`}
              disabled={disabled || !!task?.completedAt}
              onPress={() => {
                const value = new Date();
                const [hour, minute] = reminderTime.split(":").map(Number);
                value.setHours(hour, minute);
                DateTimePickerAndroid.open({
                  value,
                  mode: "time",
                  is24Hour: true,
                  onChange: (event, selected) => {
                    if (event.type === "set" && selected)
                      setReminderTime(
                        `${String(selected.getHours()).padStart(2, "0")}:${String(selected.getMinutes()).padStart(2, "0")}`,
                      );
                  },
                });
              }}
            />
          )}
          {showOptions && (
            <View style={ui.stack}>
              <Text style={[ui.caption, { color: colors.secondary }]}>
                Индивидуальная награда, монет
              </Text>
              <TextInput
                accessibilityLabel="Индивидуальная награда задачи"
                value={reward}
                onChangeText={setReward}
                keyboardType="number-pad"
                editable={!disabled}
                placeholder="По тарифу сложности"
                placeholderTextColor={colors.secondary}
                style={[
                  ui.input,
                  { color: colors.text, borderColor: colors.border },
                ]}
              />
              {task && (
                <Button
                  label="Удалить задачу"
                  tone="danger"
                  disabled={disabled}
                  onPress={confirmDelete}
                />
              )}
            </View>
          )}
          {(error || loadError) && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {error || loadError}
            </Text>
          )}
          <Button
            label={
              busy
                ? "Сохраняем…"
                : id === undefined
                  ? "Добавить задачу"
                  : "Сохранить"
            }
            tone="primary"
            disabled={disabled || !title.trim()}
            onPress={() => void save()}
          />
        </>
      )}
    </BottomSheet>
  );
}
const styles = StyleSheet.create({
  titleInput: {
    minHeight: 52,
    borderBottomWidth: 1,
    paddingVertical: 10,
    fontSize: 20,
  },
  fields: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dateGroup: {
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  dateButton: {
    minHeight: 48,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  clearDate: {
    width: 48,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  chipText: {
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
    fontWeight: "500",
  },
});
