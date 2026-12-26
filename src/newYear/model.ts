import type { Task } from "../tasks/model";

export function newYearPreference(year: number): string {
  return `new_year_${year}`;
}

// Декабрь и следующий за ним январь используют одну настройку.
export function newYearSeason(today: string): number | null {
  const monthDay = today.slice(5);
  const year = Number(today.slice(0, 4));
  if (monthDay >= "12-15") return year + 1;
  if (monthDay <= "01-10") return year;
  return null;
}

export function isNewYearDate(date: string): boolean {
  const monthDay = date.slice(5);
  return monthDay === "12-31" || monthDay === "01-01";
}

// Вызывается после сохранения отметки и обновления полного списка задач.
export function completedDay(
  tasks: readonly Pick<Task, "id" | "scheduledDate" | "completedAt">[],
  id: number,
  timestamp: string,
): boolean {
  const task = tasks.find((item) => item.id === id);
  return (
    !!task?.scheduledDate &&
    task.completedAt === timestamp &&
    !tasks.some(
      (item) => item.scheduledDate === task.scheduledDate && !item.completedAt,
    )
  );
}
