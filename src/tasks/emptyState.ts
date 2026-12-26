import type { ProjectFilter } from "../projects/model";
import type { TaskFilter } from "./model";

const filterTitles: Record<Exclude<TaskFilter, "all">, string> = {
  upcoming: "Предстоящих задач нет",
  overdue: "Просроченных задач нет",
  completed: "Завершённых задач пока нет",
  undated: "Задач без даты нет",
};

export function emptyTaskList(
  project: ProjectFilter,
  filter: TaskFilter,
  taskCount: number,
  searchQuery = "",
) {
  if (taskCount > 0 && searchQuery) {
    return {
      title: "Ничего не нашлось",
      description:
        project === "all" && filter === "all"
          ? "Попробуй другие слова."
          : "Попробуй другие слова или измени фильтры.",
    };
  }
  if (taskCount > 0 && filter !== "all") {
    return {
      title: filterTitles[filter],
      description: "Попробуй другой фильтр.",
    };
  }
  if (project === null) {
    return {
      title: "Задач без проекта нет",
      description: "Можно добавить задачу и выбрать проект позже.",
    };
  }
  if (project !== "all") {
    return {
      title: "С чего начнём проект?",
      description: "Разбей работу на шаги и запиши первый.",
    };
  }
  return {
    title: "Что нужно сделать?",
    description: "Запиши первое дело. Дату можно выбрать позже.",
  };
}
