import { validateMatrixGroup, type MatrixGroup } from "../matrix/model";
import { localDate, parseDate } from "./dates";

export type Difficulty = "low" | "medium" | "high";
export const difficultyLabels: Record<Difficulty, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
};
export type ChecklistItem = { id: string; title: string; completed: boolean };

export function validateChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) throw new Error("Некорректный чеклист.");
  const ids = new Set<string>();
  return value.map((item: unknown) => {
    if (
      !item ||
      typeof item !== "object" ||
      !("id" in item) ||
      !("title" in item) ||
      !("completed" in item) ||
      typeof item.id !== "string" ||
      !item.id.trim() ||
      ids.has(item.id) ||
      typeof item.title !== "string" ||
      !item.title.trim() ||
      typeof item.completed !== "boolean"
    )
      throw new Error("Некорректный пункт чеклиста.");
    ids.add(item.id);
    return { id: item.id, title: item.title.trim(), completed: item.completed };
  });
}

export type RepeatRule = { weekdays: number[]; endDate: string | null };
export type TaskInput = {
  dates?: string[];
  repeat?: RepeatRule;
  changeRule?: RepeatRule | null;
  matrixQuadrant?: MatrixGroup;
  projectId?: number | null;
  checklist?: ChecklistItem[];
  title: string;
  description: string;
  scheduledDate: string | null;
  difficulty?: Difficulty;
  rewardOverride?: number | null;
  reminderTime?: string | null;
};

export type Task = TaskInput & {
  seriesId?: number | null;
  seriesRule?: RepeatRule;
  occurrenceDate?: string | null;
  id: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  sortOrder: number;
  difficulty: Difficulty;
};

export type TaskFilter =
  "all" | "upcoming" | "overdue" | "completed" | "undated";
export const taskFilters: { value: TaskFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "upcoming", label: "Предстоящие" },
  { value: "overdue", label: "Просроченные" },
  { value: "completed", label: "Завершённые" },
  { value: "undated", label: "Без даты" },
];

export function createTaskDraft(
  task?: Task,
  today: string | null = localDate(),
): TaskInput & { difficulty: Difficulty } {
  return {
    ...(task?.projectId === undefined ? {} : { projectId: task.projectId }),
    title: task?.title ?? "",
    description: task?.description ?? "",
    ...(task?.checklist === undefined
      ? {}
      : { checklist: task.checklist.map((item) => ({ ...item })) }),
    scheduledDate: task ? task.scheduledDate : today,
    difficulty: task?.difficulty ?? "medium",
  };
}

export function validateTask(
  input: TaskInput,
): TaskInput & { difficulty: Difficulty } {
  const title = input.title.trim();
  if (!title) throw new Error("Введите название задачи.");
  if (input.scheduledDate !== null) parseDate(input.scheduledDate);
  if (input.matrixQuadrant !== undefined)
    validateMatrixGroup(input.matrixQuadrant);
  if (
    input.projectId != null &&
    (!Number.isSafeInteger(input.projectId) || input.projectId < 1)
  )
    throw new Error("Некорректный проект задачи.");
  const difficulty = input.difficulty ?? "medium";
  if (
    input.rewardOverride !== undefined &&
    input.rewardOverride !== null &&
    (!Number.isSafeInteger(input.rewardOverride) || input.rewardOverride < 0)
  )
    throw new Error("Награда должна быть целым неотрицательным числом.");
  if (!Object.hasOwn(difficultyLabels, difficulty))
    throw new Error("Некорректная сложность.");
  if (
    input.reminderTime != null &&
    (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.reminderTime) ||
      input.scheduledDate === null)
  )
    throw new Error("Для напоминания укажите дату и время в формате ЧЧ:ММ.");
  return {
    ...input,
    title,
    description: input.description.trim(),
    difficulty,
    ...(input.checklist === undefined
      ? {}
      : { checklist: validateChecklist(input.checklist) }),
  };
}

export function filterTasks(
  tasks: readonly Task[],
  filter: TaskFilter,
  today: string,
): Task[] {
  return compactSeries(tasks, today).filter((task) => {
    switch (filter) {
      case "upcoming":
        return (
          !task.completedAt &&
          task.scheduledDate !== null &&
          task.scheduledDate >= today
        );
      case "overdue":
        return (
          !task.completedAt &&
          task.scheduledDate !== null &&
          task.scheduledDate < today
        );
      case "completed":
        return task.completedAt !== null;
      case "undated":
        return !task.completedAt && task.scheduledDate === null;
      case "all":
        return true;
    }
  });
}

export function dayProgress(
  tasks: readonly Task[],
  date: string,
): { completed: number; total: number; percent: number } {
  const planned = tasks.filter((task) => task.scheduledDate === date);
  const completed = planned.filter((task) => task.completedAt !== null).length;
  return {
    completed,
    total: planned.length,
    percent: planned.length
      ? Math.round((completed / planned.length) * 100)
      : 0,
  };
}

// Даты ISO сортируются хронологически; задачи без даты остаются в конце.
export function sortTasksByDate(tasks: readonly Task[]): Task[] {
  return [...tasks].sort((first, second) => {
    if (first.scheduledDate !== second.scheduledDate) {
      if (first.scheduledDate === null) return 1;
      if (second.scheduledDate === null) return -1;
      return first.scheduledDate.localeCompare(second.scheduledDate);
    }
    return first.sortOrder - second.sortOrder || first.id - second.id;
  });
}

// История и просроченные дела видны целиком. Из активных будущих оставляем ближайшее.
export function compactSeries(tasks: readonly Task[], today: string): Task[] {
  const next = new Map<number, Task>();
  const upcoming = (task: Task) =>
    task.seriesId != null &&
    !task.completedAt &&
    task.scheduledDate &&
    task.scheduledDate >= today;
  for (const task of tasks) {
    if (!upcoming(task)) continue;
    const previous = next.get(task.seriesId!);
    if (!previous || task.scheduledDate! < previous.scheduledDate!)
      next.set(task.seriesId!, task);
  }
  return tasks.filter(
    (task) => !upcoming(task) || next.get(task.seriesId!) === task,
  );
}
