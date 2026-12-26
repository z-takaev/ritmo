import { parseRewardOverride } from "../coins/rewardOverride";
import type { MatrixGroup } from "../matrix/model";
import { reminderTimestamp } from "../reminders/model";
import {
  createTaskDraft,
  type ChecklistItem,
  type Difficulty,
  type Task,
  type TaskInput,
} from "./model";
import { scheduleFromRule, scheduleInput, type Schedule } from "./schedule";

export type TaskFormFields = {
  title: string;
  description: string;
  checklist: ChecklistItem[];
  date: string | null;
  schedule: Schedule;
  reminderTime: string | null;
  difficulty: Difficulty;
  projectId: number | null;
  matrixQuadrant: MatrixGroup;
  reward: string;
};

type Defaults = {
  initialDate?: string | null;
  projectId?: number | null;
  matrixQuadrant?: MatrixGroup;
};

export function initialTaskFields(
  task?: Task,
  defaults?: Defaults,
): TaskFormFields {
  const draft = createTaskDraft(task, defaults?.initialDate);
  return {
    title: draft.title,
    description: draft.description,
    checklist: draft.checklist ?? [],
    date: draft.scheduledDate,
    schedule: scheduleFromRule(task?.seriesRule),
    reminderTime: task?.reminderTime ?? null,
    difficulty: draft.difficulty,
    projectId: task?.projectId ?? defaults?.projectId ?? null,
    matrixQuadrant: task?.matrixQuadrant ?? defaults?.matrixQuadrant ?? null,
    reward: task?.rewardOverride?.toString() ?? "",
  };
}

export function prepareTaskSave(
  fields: TaskFormFields,
  task?: Task,
  now = Date.now(),
) {
  const { date, reminderTime, reward, checklist, schedule, ...details } =
    fields;
  const rewardOverride = parseRewardOverride(reward);
  const needsPermission =
    !!reminderTime &&
    !task?.completedAt &&
    (reminderTime !== task?.reminderTime || date !== task?.scheduledDate);
  if (
    needsPermission &&
    (!date || reminderTimestamp(date, reminderTime) <= now)
  )
    throw new Error("Выберите будущую дату и время напоминания.");

  const input: TaskInput = {
    ...details,
    reminderTime,
    rewardOverride,
    checklist: checklist.filter((item) => item.title.trim()),
    scheduledDate: date,
    ...scheduleInput(schedule, task),
  };
  return { input, needsPermission };
}
