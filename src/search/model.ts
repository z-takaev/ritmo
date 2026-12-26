import type { Task } from "../tasks/model";
import type { Habit } from "../habits/model";
import type { Goal } from "../goals/model";
import type { Project } from "../projects/model";
export type SearchKind = "task" | "habit" | "goal" | "project";
export type SearchResult = {
  id: number;
  kind: SearchKind;
  title: string;
  detail: string;
};
const normalize = (value: string) =>
  value.toLocaleLowerCase("ru").replace(/ё/g, "е").trim();
type SearchIndexEntry = SearchResult & {
  text: string;
  normalizedTitle: string;
};

function taskSearchText(task: Task) {
  return `${task.title} ${task.description} ${(task.checklist ?? []).map((item) => item.title).join(" ")}`;
}

function searchWords(query: string) {
  return normalize(query).split(/\s+/).filter(Boolean);
}

export function filterTaskSearch(tasks: Task[], query: string): Task[] {
  const words = searchWords(query);
  if (!words.length) return tasks;
  return tasks.filter((task) => {
    const text = normalize(taskSearchText(task));
    return words.every((word) => text.includes(word));
  });
}

export function createSearchIndex(
  tasks: readonly Task[],
  habits: readonly Habit[],
  goals: readonly Goal[],
  projects: readonly Project[],
): SearchIndexEntry[] {
  const projectTitles = new Map(
    projects.map((project) => [project.id, project.title]),
  );
  const items: (SearchResult & { text: string })[] = [
    ...tasks.map((task) => ({
      id: task.id,
      kind: "task" as const,
      title: task.title,
      detail: [
        "Задача",
        task.completedAt ? "Выполнена" : (task.scheduledDate ?? "Без даты"),
        projectTitles.get(task.projectId ?? -1),
      ]
        .filter(Boolean)
        .join(" · "),
      text: taskSearchText(task),
    })),
    ...habits.map((habit) => ({
      id: habit.id,
      kind: "habit" as const,
      title: habit.title,
      detail: "Привычка",
      text: habit.title,
    })),
    ...goals.map((goal) => ({
      id: goal.id,
      kind: "goal" as const,
      title: goal.title,
      detail:
        goal.type === "wish" ? "Награда за монеты" : "Награда за достижение",
      text: `${goal.title} ${goal.condition} ${goal.reward}`,
    })),
    ...projects.map((project) => ({
      id: project.id,
      kind: "project" as const,
      title: project.title,
      detail: "Проект",
      text: project.title,
    })),
  ];
  return items.map((item) => ({
    ...item,
    text: normalize(item.text),
    normalizedTitle: normalize(item.title),
  }));
}

export function searchIndex(
  query: string,
  index: readonly SearchIndexEntry[],
): SearchResult[] {
  const words = searchWords(query);
  if (!words.length) return [];
  return index
    .filter((item) => words.every((word) => item.text.includes(word)))
    .sort(
      (a, b) =>
        Number(!a.normalizedTitle.startsWith(words[0])) -
          Number(!b.normalizedTitle.startsWith(words[0])) ||
        a.title.localeCompare(b.title, "ru") ||
        a.id - b.id,
    );
}

export function searchItems(
  query: string,
  tasks: readonly Task[],
  habits: readonly Habit[],
  goals: readonly Goal[],
  projects: readonly Project[],
): SearchResult[] {
  return searchIndex(query, createSearchIndex(tasks, habits, goals, projects));
}
