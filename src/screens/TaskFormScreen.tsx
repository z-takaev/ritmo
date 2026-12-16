import { RewardField } from "../coins/CoinField";
import { TaskLoadState } from "../tasks/TaskLoadState";
import { MatrixOptions } from "../matrix/MatrixOptions";
import {
  matrixQuadrants,
  matrixGroupLabel,
  type MatrixGroup,
} from "../matrix/model";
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
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { BottomSheet } from "../components/BottomSheet";
import { ListDisclosure, IconButton } from "../components/controls";
import { Button, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { formatDate, localDate } from "../tasks/dates";
import { TaskChecklist } from "../tasks/TaskChecklist";
import { DatePicker } from "../components/DatePicker";
import { FormChip } from "../components/FormChip";
import { DifficultyBadge } from "../tasks/DifficultyBadge";
import { DifficultyPicker } from "../tasks/DifficultyPicker";
import {
  createTaskDraft,
  difficultyLabels,
  type Difficulty,
} from "../tasks/model";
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
  type Picker = "date" | "matrix" | "difficulty" | "project";
  const [picker, setPicker] = useState<Picker | null>(null);
  function togglePicker(next: Picker) {
    Keyboard.dismiss();
    setPicker((current) => (current === next ? null : next));
  }
  const projects = useProjects();
  const [projectId, setProjectId] = useState<number | null>(
    task?.projectId ?? route.params?.projectId ?? null,
  );
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const dictation = useDictation((field, text) => {
    if (field === "title") setTitle(text);
    else setDescription(text);
  });
  const [checklist, setChecklist] = useState(initial.checklist ?? []);
  const [date, setDate] = useState(initial.scheduledDate);
  const [difficulty, setDifficulty] = useState<Difficulty>(initial.difficulty);
  const [difficultyChosen, setDifficultyChosen] = useState(id !== undefined);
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
        matrixQuadrant,
        projectId,
        reminderTime,
        rewardOverride: reward.trim() ? Number(reward.trim()) : null,
        title,
        description,
        checklist: checklist.filter((item) => item.title.trim()),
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
  const deleteTask = () => {
    if (id !== undefined && !disabled)
      void remove(id)
        .then(() => navigation.goBack())
        .catch(() => setError("Не удалось удалить задачу."));
  };

  const dirty = useFormDirty({
    matrixQuadrant,
    title,
    description,
    checklist,
    date,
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
              disabled={disabled || !title.trim()}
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
            autoFocus={id === undefined && !autoDictation}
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
          <View>
            <View style={styles.fields}>
              <FormChip
                accessibilityLabel={`Дата задачи: ${date ? formatDate(date) : "без даты"}. Изменить`}
                expanded={picker === "date"}
                disabled={disabled}
                onPress={() => {
                  togglePicker("date");
                }}
              >
                <AppIcon name="today" size={17} color={colors.accentText} />
                <Text style={[styles.chipText, { color: colors.text }]}>
                  {date === localDate()
                    ? "Сегодня"
                    : date
                      ? formatDate(date, { day: "numeric", month: "short" })
                      : "Без даты"}
                </Text>
              </FormChip>
              <FormChip
                accessibilityLabel={`Сложность: ${difficultyLabels[difficulty]}. Изменить`}
                selected={difficultyChosen}
                expanded={picker === "difficulty"}
                disabled={disabled}
                onPress={() => {
                  togglePicker("difficulty");
                }}
              >
                <View importantForAccessibility="no-hide-descendants">
                  <DifficultyBadge
                    difficulty={difficulty}
                    labelSize={13}
                    showLabel={difficultyChosen}
                  />
                </View>
              </FormChip>
              <View style={{ maxWidth: 160 }}>
                <FormChip
                  accessibilityLabel={`Проект: ${selectedProject?.title ?? "Без проекта"}. Выбрать`}
                  selected={!!selectedProject}
                  expanded={picker === "project"}
                  disabled={disabled}
                  onPress={() => {
                    togglePicker("project");
                  }}
                >
                  <AppIcon
                    name="projects"
                    size={17}
                    color={selectedProject?.color ?? colors.accentText}
                  />
                  {(id !== undefined || selectedProject) && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.chipText,
                        { color: colors.text, flexShrink: 1 },
                      ]}
                    >
                      {selectedProject?.title ?? "Проект"}
                    </Text>
                  )}
                </FormChip>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  gap: 0,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <FormChip
                  accessibilityLabel={`Напоминание: ${reminderTime ?? "Выключено"}`}
                  accessibilityRole="checkbox"
                  selected={reminderTime !== null}
                  disabled={disabled || !!task?.completedAt || !date}
                  onPress={() => {
                    Keyboard.dismiss();
                    setPicker(null);
                    if (reminderTime) {
                      setReminderTime(null);
                      return;
                    }
                    setError(null);
                    setPermissionBusy(true);
                    void reminders
                      .requestPermission()
                      .then(() => {
                        const next = new Date(Date.now() + 60 * 60 * 1000);
                        setReminderTime(
                          `${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`,
                        );
                      })
                      .catch((reason: unknown) =>
                        setError(
                          reason instanceof Error
                            ? reason.message
                            : "Не удалось включить напоминание.",
                        ),
                      )
                      .finally(() => setPermissionBusy(false));
                  }}
                >
                  <AppIcon name="bell" size={17} color={colors.accentText} />
                  {id !== undefined && !reminderTime && (
                    <Text style={[styles.chipText, { color: colors.text }]}>
                      Напомнить
                    </Text>
                  )}
                </FormChip>
                {reminderTime && (
                  <FormChip
                    selected
                    accessibilityLabel={`Время напоминания: ${reminderTime}. Изменить`}
                    disabled={disabled || !!task?.completedAt}
                    onPress={() => {
                      Keyboard.dismiss();
                      setPicker(null);
                      const value = new Date();
                      const [hour, minute] = reminderTime
                        .split(":")
                        .map(Number);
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
                  >
                    {" "}
                    <Text
                      style={[styles.chipText, { color: colors.accentText }]}
                    >
                      {reminderTime}
                    </Text>
                    <AppIcon name="edit" size={14} color={colors.accentText} />
                  </FormChip>
                )}
              </View>
              {matrixVisible && (
                <FormChip
                  accessibilityLabel={`Матрица: ${matrixGroupLabel(matrixQuadrant)}. Изменить`}
                  selected={matrixQuadrant !== null}
                  expanded={picker === "matrix"}
                  disabled={disabled}
                  onPress={() => {
                    togglePicker("matrix");
                  }}
                >
                  <AppIcon name="matrix" size={17} color={colors.accentText} />
                  {matrixQuadrant !== null && (
                    <Text style={[styles.chipText, { color: colors.text }]}>
                      {
                        matrixQuadrants.find(
                          (item) => item.value === matrixQuadrant,
                        )?.numeral
                      }
                    </Text>
                  )}
                </FormChip>
              )}
            </View>
          </View>
          {picker === "matrix" && matrixVisible && (
            <MatrixOptions
              value={matrixQuadrant}
              disabled={disabled}
              onChange={(value) => {
                setMatrixQuadrant(value);
                setPicker(null);
              }}
            />
          )}
          <TaskLoadState />
          {picker === "project" && (
            <ProjectOptions
              value={projectId}
              disabled={disabled}
              onChange={(value) => {
                if (value !== "all") setProjectId(value);
                setPicker(null);
              }}
            />
          )}
          {picker === "date" && (
            <DatePicker
              value={date}
              disabled={disabled}
              onSelect={(value) => {
                setDate(value);
                if (!value) setReminderTime(null);
                setPicker(null);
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
                setPicker(null);
              }}
            />
          )}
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
  fields: {
    marginHorizontal: -3,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 0,
    rowGap: 0,
  },
  chipText: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 19,
    includeFontPadding: false,
    fontWeight: "500",
  },
});
