import type { Task } from "../tasks/model";

export const matrixQuadrants = [
  {
    value: "do",
    label: "Срочно и важно",
    description: "Сделать сейчас",
    numeral: "I",
    color: "matrixDo",
  },
  {
    value: "plan",
    label: "Не срочно, но важно",
    description: "Запланировать",
    numeral: "II",
    color: "matrixPlan",
  },
  {
    value: "delegate",
    label: "Срочно, но не важно",
    description: "Делегировать",
    numeral: "III",
    color: "matrixDelegate",
  },
  {
    value: "review",
    label: "Не срочно и не важно",
    description: "Пересмотреть",
    numeral: "IV",
    color: "matrixReview",
  },
] as const;
export type MatrixQuadrant = (typeof matrixQuadrants)[number]["value"];
export type MatrixGroup = MatrixQuadrant | null;

export function validateMatrixGroup(
  value: unknown,
): asserts value is MatrixGroup {
  if (value !== null && !matrixQuadrants.some((item) => item.value === value))
    throw new Error("Некорректный квадрант матрицы.");
}

// NULL остаётся совместимым с существующими задачами и копиями, но отдельной группы не образует.
export function effectiveMatrixQuadrant(
  value: MatrixGroup | undefined,
): MatrixQuadrant {
  return value ?? "review";
}

export function matrixGroupLabel(value: MatrixGroup): string {
  return matrixQuadrants.find(
    (item) => item.value === effectiveMatrixQuadrant(value),
  )!.label;
}

export function tasksInMatrixGroup(
  tasks: readonly Task[],
  group: MatrixGroup,
): Task[] {
  return tasks.filter(
    (task) =>
      effectiveMatrixQuadrant(task.matrixQuadrant) ===
      effectiveMatrixQuadrant(group),
  );
}

export function groupMatrixTasks(
  tasks: readonly Task[],
): Record<MatrixQuadrant, { active: Task[]; completed: Task[] }> {
  const groups: Record<MatrixQuadrant, { active: Task[]; completed: Task[] }> =
    {
      do: { active: [], completed: [] },
      plan: { active: [], completed: [] },
      delegate: { active: [], completed: [] },
      review: { active: [], completed: [] },
    };
  for (const task of tasks) {
    const group = groups[effectiveMatrixQuadrant(task.matrixQuadrant)];
    (task.completedAt ? group.completed : group.active).push(task);
  }
  return groups;
}

export type DropBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};
export type MatrixDropTarget = DropBounds & { quadrant: MatrixQuadrant };

export function matrixDropTarget(
  targets: readonly MatrixDropTarget[],
  x: number,
  y: number,
): MatrixQuadrant | null {
  return (
    targets.find(
      (target) =>
        target.width > 0 &&
        target.height > 0 &&
        x >= target.x &&
        x < target.x + target.width &&
        y >= target.y &&
        y < target.y + target.height,
    )?.quadrant ?? null
  );
}
