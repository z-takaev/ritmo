import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { BottomSheet } from "../components/BottomSheet";
import { IconButton } from "../components/controls";
import { usePickers } from "../components/PickerProvider";
import { Button, ui } from "../components/ui";
import { useFormDirty } from "../components/useFormDirty";
import type { RootStackParams } from "../navigation/types";
import { useProjects } from "../projects/ProjectsProvider";
import { useReminders } from "../reminders/RemindersProvider";
import {
  DictationStatus,
  DictationTitleInput,
} from "../speech/DictationControls";
import { useAutoDictation } from "../speech/useAutoDictation";
import { useDictation } from "../speech/useDictation";
import type { ChecklistItem } from "../tasks/model";
import { scheduleInput } from "../tasks/schedule";
import { chooseScope } from "../tasks/taskActions";
import { TaskExtraFields } from "../tasks/TaskExtraFields";
import {
  initialTaskFields,
  prepareTaskSave,
  type TaskFormFields,
} from "../tasks/taskForm";
import { TaskLoadState } from "../tasks/TaskLoadState";
import {
  TaskParameterEditor,
  type ParameterPreview,
} from "../tasks/TaskParameterEditor";
import { useTasks } from "../tasks/TasksProvider";
import { useTheme } from "../theme/ThemeProvider";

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
  preview?: ParameterPreview & {
    title: string;
    description?: string;
    recording?: boolean;
    expanded?: boolean;
    checklist?: ChecklistItem[];
    reward?: string;
    scroll?: number;
  };
}) {
  const { chooseTime } = usePickers();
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
  const [fields, setFields] = useState(() =>
    initialTaskFields(task, route.params),
  );
  const [expanded, setExpanded] = useState(
    !!fields.description || !!fields.checklist.length,
  );

  function updateFields(changes: Partial<TaskFormFields>) {
    setFields((current) => ({ ...current, ...changes }));
  }
  const { reminderTime, schedule } = fields;
  const title = preview?.title ?? fields.title;
  const dirty = useFormDirty({ ...fields, title });
  const projects = useProjects();
  const liveDictation = useDictation((field, text) => {
    updateFields({ [field]: text });
  });
  const dictation = preview?.recording
    ? {
        ...liveDictation,
        active: true,
        phase: "recording" as const,
        field: "title" as const,
      }
    : liveDictation;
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
    !preview && id === undefined && route.params?.startDictation === true;
  useAutoDictation(autoDictation, !formBusy, dictation, title);
  const chooseReminder = () => {
    setError(null);
    chooseTime(reminderTime, (time) => {
      if (time === reminderTime) return;
      if (time === null) {
        updateFields({ reminderTime: null });
        return;
      }
      setPermissionBusy(true);
      void reminders
        .requestPermission()
        .then(() => updateFields({ reminderTime: time }))
        .catch((reason: unknown) =>
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось включить напоминание.",
          ),
        )
        .finally(() => setPermissionBusy(false));
    });
  };
  const save = () =>
    chooseScope(
      task,
      false,
      (following) => void persist(following),
      scheduleInput(schedule, task).changeRule !== undefined,
    );
  const persist = async (following: boolean) => {
    if (disabled || saveLocked.current) return;
    saveLocked.current = true;
    setSaving(true);
    setError(null);
    try {
      const { input, needsPermission } = prepareTaskSave(
        { ...fields, title },
        task,
      );
      if (needsPermission) await reminders.requestPermission();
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

  return (
    <BottomSheet
      previewScroll={preview?.scroll}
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
            onChangeText={(title) => updateFields({ title })}
            disabled={formBusy}
            placeholder="Что нужно сделать?"
            onSubmitEditing={() => {
              if (title.trim()) void save();
            }}
          />
          <DictationStatus dictation={dictation} />
          <TaskParameterEditor
            fields={fields}
            task={task}
            preview={preview}
            disabled={disabled}
            onChange={updateFields}
            onReminder={chooseReminder}
          />
          <TaskLoadState />
          <TaskExtraFields
            description={preview?.description ?? fields.description}
            checklist={preview?.checklist ?? fields.checklist}
            difficulty={preview?.difficulty ?? fields.difficulty}
            reward={preview?.reward ?? fields.reward}
            expanded={preview?.expanded ?? expanded}
            onExpand={setExpanded}
            formBusy={formBusy}
            dictation={dictation}
            onChange={updateFields}
          />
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
