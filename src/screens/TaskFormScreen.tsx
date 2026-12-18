import { RewardField } from "../coins/CoinField";
import { TaskLoadState } from "../tasks/TaskLoadState";
import { MatrixOptions } from "../matrix/MatrixOptions";
import type { MatrixGroup } from "../matrix/model";
import { useSettings } from "../settings/SettingsProvider";
import { useFormDirty } from "../components/useFormDirty";
import { ProjectOptions } from "../projects/ProjectPicker";
import { useProjects } from "../projects/ProjectsProvider";
import { useAutoDictation } from "../speech/useAutoDictation";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useReminders } from "../reminders/RemindersProvider";
import { reminderTimestamp } from "../reminders/model";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import {
  Keyboard,
  LayoutAnimation,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { BottomSheet } from "../components/BottomSheet";
import { ListDisclosure, IconButton } from "../components/controls";
import { Button, ui } from "../components/ui";
import { useReducedNavigationMotion } from "../navigation/motion";
import type { RootStackParams } from "../navigation/types";
import { TaskChecklist } from "../tasks/TaskChecklist";
import {
  TaskSchedule,
  scheduleFromRule,
  ruleFromSchedule,
} from "../tasks/TaskSchedule";
import { chooseScope } from "../tasks/taskActions";
import { DatePicker } from "../components/DatePicker";
import { TaskParameters, type TaskPicker } from "../tasks/TaskParameters";
import { DifficultyPicker } from "../tasks/DifficultyPicker";
import { createTaskDraft, type Difficulty } from "../tasks/model";
import { useTasks } from "../tasks/TasksProvider";
import { useTheme } from "../theme/ThemeProvider";
import { useDictation } from "../speech/useDictation";
import {
  DictationButton,
  DictationStatus,
  DictationTitleInput,
} from "../speech/DictationControls";

export function TaskFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "TaskForm">) {
  return <TaskForm navigation={navigation} route={route} />;
}

export function TaskForm({
  navigation,
  route,
  preview,
}: {
  navigation: { goBack: () => void };
  route: { params?: RootStackParams["TaskForm"] };
  preview?: { title: string };
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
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
  const initial = createTaskDraft(task, route.params?.initialDate);
  const settings = useSettings();
  const matrixVisible =
    settings.bottomTabs.includes("Matrix") ||
    settings.sideMenu.includes("Matrix");
  const [matrixQuadrant, setMatrixQuadrant] = useState<MatrixGroup>(
    task?.matrixQuadrant ?? route.params?.matrixQuadrant ?? null,
  );
  const [picker, setPicker] = useState<TaskPicker | null>(null);
  const reducedMotion = useReducedNavigationMotion();
  function changePicker(next: TaskPicker | null) {
    if (picker === next) return;
    if (!reducedMotion) {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(180, "easeInEaseOut", "opacity"),
      );
    }
    setPicker(next);
  }
  function togglePicker(next: TaskPicker) {
    Keyboard.dismiss();
    changePicker(picker === next ? null : next);
  }
  const projects = useProjects();
  const [projectId, setProjectId] = useState<number | null>(
    task?.projectId ?? route.params?.projectId ?? null,
  );
  const [draftTitle, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const title = preview?.title ?? draftTitle;
  const dictation = useDictation((field, text) => {
    if (field === "title") setTitle(text);
    else setDescription(text);
  });
  const [checklist, setChecklist] = useState(initial.checklist ?? []);
  const [schedule, setSchedule] = useState(() =>
    scheduleFromRule(task?.seriesRule),
  );
  const rule = ruleFromSchedule(schedule);
  const changedRule =
    !!task?.seriesId &&
    !task.completedAt &&
    JSON.stringify(rule) !==
      JSON.stringify(ruleFromSchedule(scheduleFromRule(task.seriesRule)));
  const [date, setDate] = useState(initial.scheduledDate);
  const [dateChosen, setDateChosen] = useState(false);
  const [difficultyChosen, setDifficultyChosen] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>(initial.difficulty);
  const [reward, setReward] = useState(
    task?.rewardOverride == null ? "" : String(task.rewardOverride),
  );
  const [reminderTime, setReminderTime] = useState<string | null>(
    task?.reminderTime ?? null,
  );
  const selectedProject = projects.projects.find(
    (item) => item.id === projectId,
  );
  const [showOptions, setShowOptions] = useState(
    !!initial.description || !!initial.checklist?.length,
  );
  const saveLocked = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = id !== undefined && !task;
  const formBusy =
    saving ||
    permissionBusy ||
    busy ||
    loading ||
    !!loadError ||
    missing ||
    projects.busy ||
    projects.loading ||
    !!projects.error;
  const disabled = formBusy || dictation.active;
  const autoDictation =
    id === undefined && route.params?.startDictation === true;
  useAutoDictation(autoDictation, !formBusy, dictation, title);
  const chooseReminder = () => {
    Keyboard.dismiss();
    changePicker(null);
    setError(null);
    const value = new Date(Date.now() + 60 * 60 * 1000);
    if (reminderTime) {
      const [hour, minute] = reminderTime.split(":").map(Number);
      value.setHours(hour, minute);
    }
    DateTimePickerAndroid.open({
      value,
      mode: "time",
      is24Hour: true,
      neutralButton: reminderTime ? { label: "Отключить" } : undefined,
      onNeutralButtonPress: () => setReminderTime(null),
      onValueChange: (_, selected) => {
        const time = [selected.getHours(), selected.getMinutes()]
          .map((part) => String(part).padStart(2, "0"))
          .join(":");
        if (time === reminderTime) return;
        setPermissionBusy(true);
        void reminders
          .requestPermission()
          .then(() => setReminderTime(time))
          .catch((reason: unknown) =>
            setError(
              reason instanceof Error
                ? reason.message
                : "Не удалось включить напоминание.",
            ),
          )
          .finally(() => setPermissionBusy(false));
      },
      onError: () => setError("Не удалось открыть выбор времени."),
    });
  };
  const save = () =>
    chooseScope(
      task,
      false,
      (following) => void persist(following),
      changedRule,
    );
  const persist = async (following: boolean) => {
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
        matrixQuadrant,
        projectId,
        reminderTime,
        rewardOverride: reward.trim() ? Number(reward.trim()) : null,
        title,
        description,
        checklist: checklist.filter((item) => item.title.trim()),
        scheduledDate: date,
        dates: schedule.mode === "dates" ? schedule.dates : undefined,
        repeat: task?.seriesId ? undefined : rule,
        changeRule: changedRule ? (rule ?? null) : undefined,
        difficulty,
      };
      if (id !== undefined) await update(id, input, following);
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
  const deleteTask = () => {
    if (id !== undefined && !disabled)
      chooseScope(
        task,
        true,
        (following) =>
          void remove(id, following)
            .then(() => navigation.goBack())
            .catch(() => setError("Не удалось удалить задачу.")),
      );
  };

  const dirty = useFormDirty({
    matrixQuadrant,
    title,
    description,
    checklist,
    date,
    schedule,
    difficulty,
    projectId,
    reminderTime,
    reward,
  });
  return (
    <BottomSheet
      icon="tasks"
      footer={
        !missing && (
          <View style={ui.formActions}>
            <Button
              label={
                saving || busy
                  ? "Сохраняем…"
                  : id === undefined
                    ? "Добавить задачу"
                    : "Сохранить"
              }
              tone="primary"
              size="form"
              disabled={
                disabled ||
                !title.trim() ||
                (schedule.mode === "dates" && !schedule.dates.length) ||
                (schedule.mode === "weekly" && !schedule.days.length)
              }
              onPress={() => void save()}
            />
            {task && (
              <IconButton
                icon="trash"
                label="Удалить задачу"
                tone="danger"
                disabled={disabled}
                onPress={deleteTask}
              />
            )}
          </View>
        )
      }
      dirty={dirty}
      title={id === undefined ? "Новая задача" : "Изменить задачу"}
      onClose={() => navigation.goBack()}
      disabled={busy || saving || permissionBusy}
    >
      {missing && (loading || loadError) ? (
        <TaskLoadState />
      ) : missing ? (
        <Text style={[ui.body, { color: colors.danger }]}>
          Задача не найдена.
        </Text>
      ) : (
        <>
          <DictationTitleInput
            dictation={dictation}
            autoFocus={!preview && id === undefined && !autoDictation}
            accessibilityLabel="Название задачи, обязательное поле"
            value={title}
            onChangeText={setTitle}
            disabled={formBusy}
            placeholder="Что нужно сделать?"
            onSubmitEditing={() => {
              if (title.trim()) void save();
            }}
          />
          <DictationStatus dictation={dictation} />
          <TaskParameters
            date={date}
            dateChosen={!!task || dateChosen}
            difficultyChosen={!!task || difficultyChosen}
            schedule={schedule}
            reminder={reminderTime}
            difficulty={difficulty}
            project={selectedProject}
            matrix={matrixQuadrant}
            matrixVisible={matrixVisible}
            completed={!!task?.completedAt}
            disabled={disabled}
            picker={picker}
            onToggle={togglePicker}
            onReminder={chooseReminder}
          >
            {picker === "matrix" && matrixVisible && (
              <MatrixOptions
                value={matrixQuadrant}
                disabled={disabled}
                onChange={(value) => {
                  setMatrixQuadrant(value);
                  changePicker(null);
                }}
              />
            )}
            {picker === "project" && (
              <ProjectOptions
                value={projectId}
                disabled={disabled}
                onChange={(value) => {
                  if (value !== "all") setProjectId(value);
                  changePicker(null);
                }}
              />
            )}
            {picker === "date" && (
              <DatePicker
                value={date}
                disabled={disabled}
                onSelect={(value) => {
                  setDate(value);
                  setDateChosen(!!value);
                  if (!value) {
                    setReminderTime(null);
                    if (!task?.seriesId) setSchedule(scheduleFromRule());
                  }
                  changePicker(null);
                }}
              />
            )}
            {picker === "difficulty" && (
              <DifficultyPicker
                value={difficulty}
                disabled={disabled}
                onChange={(value) => {
                  setDifficulty(value);
                  setDifficultyChosen(true);
                  changePicker(null);
                }}
              />
            )}
            {picker === "repeat" && !task?.completedAt && (
              <TaskSchedule
                value={date}
                schedule={schedule}
                onChange={setSchedule}
                disabled={disabled}
                editing={!!task}
                onDate={(value, close) => {
                  setDate(value);
                  if (value !== date) setDateChosen(!!value);
                  if (!value) setReminderTime(null);
                  if (close) changePicker(null);
                }}
              />
            )}
          </TaskParameters>
          <TaskLoadState />
          <ListDisclosure
            inForm
            label="Дополнительно"
            expanded={showOptions}
            disabled={formBusy}
            onPress={() => {
              const expanded = !showOptions;
              if (
                !expanded &&
                dictation.field === "description" &&
                dictation.active
              )
                void dictation.cancel();
              setShowOptions(expanded);
            }}
          />
          {showOptions && (
            <View style={ui.stack}>
              <View
                style={[
                  styles.detailBlock,
                  {
                    backgroundColor: colors.background,
                    borderColor:
                      descriptionFocused ||
                      (dictation.active && dictation.field === "description")
                        ? colors.accentText
                        : colors.border,
                  },
                ]}
              >
                <View style={styles.descriptionHeading}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.blockTitle, { color: colors.text, flex: 1 }]}
                  >
                    Краткое описание
                  </Text>
                  <DictationButton
                    dictation={dictation}
                    field="description"
                    value={description}
                    disabled={formBusy}
                  />
                </View>
                <TextInput
                  accessibilityLabel="Краткое описание задачи"
                  value={description}
                  onChangeText={setDescription}
                  onFocus={() => setDescriptionFocused(true)}
                  onBlur={() => setDescriptionFocused(false)}
                  editable={!disabled}
                  multiline
                  numberOfLines={3}
                  placeholder="Добавьте детали задачи"
                  placeholderTextColor={colors.secondary}
                  selectionColor={colors.accentText}
                  underlineColorAndroid="transparent"
                  style={[
                    styles.descriptionInput,
                    { color: colors.text, height: 66 * fontScale },
                  ]}
                />
              </View>
              <TaskChecklist
                items={checklist}
                onChange={setChecklist}
                disabled={disabled}
              />
              <RewardField
                difficulty={difficulty}
                accessibilityLabel="Индивидуальная награда задачи"
                value={reward}
                onChangeText={setReward}
                editable={!disabled}
              />
            </View>
          )}
          {error && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {error}
            </Text>
          )}
        </>
      )}
    </BottomSheet>
  );
}
const styles = StyleSheet.create({
  descriptionHeading: { flexDirection: "row", alignItems: "center" },
  detailBlock: { padding: 12, borderWidth: 1, borderRadius: 12, gap: 8 },
  blockTitle: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  descriptionInput: {
    fontSize: 15,
    lineHeight: 22,
    padding: 0,
    textAlignVertical: "top",
    includeFontPadding: false,
  },
});
