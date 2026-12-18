import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { useSQLiteContext } from "expo-sqlite";
import { useFeedback } from "../components/FeedbackProvider";
import { useTasks } from "../tasks/TasksProvider";
import { ProjectRepository } from "./repository";
import type { Project, ProjectInput } from "./model";

type ProjectsContextValue = {
  projects: Project[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  reload: () => Promise<void>;
  create: (input: ProjectInput) => Promise<number>;
  update: (id: number, input: ProjectInput) => Promise<void>;
  remove: (id: number) => Promise<void>;
  reorder: (ids: readonly number[]) => Promise<void>;
};
const Context = createContext<ProjectsContextValue | null>(null);
export function ProjectsProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const repository = useMemo(() => new ProjectRepository(database), [database]);
  const { reload: reloadTasks } = useTasks();
  const feedback = useFeedback();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const generation = useRef(0);
  const reload = useCallback(async () => {
    const request = ++generation.current;
    try {
      const data = await repository.list();
      if (request === generation.current) {
        setProjects(data);
        setError(null);
      }
    } catch {
      if (request === generation.current)
        setError("Не удалось загрузить проекты.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [repository]);
  useEffect(() => {
    void reload();
  }, [reload]);
  const mutate = useCallback(
    async <T,>(operation: () => Promise<T>): Promise<T> => {
      if (locked.current) throw new Error("Дождитесь сохранения проекта.");
      locked.current = true;
      setBusy(true);
      generation.current++;
      try {
        const result = await operation();
        await Promise.all([reload(), reloadTasks()]);
        return result;
      } finally {
        locked.current = false;
        setBusy(false);
      }
    },
    [reload, reloadTasks],
  );
  const value = useMemo<ProjectsContextValue>(
    () => ({
      projects,
      loading,
      busy,
      error,
      reload,
      create: (input) => mutate(() => repository.create(input)),
      update: (id, input) => mutate(() => repository.update(id, input)),
      reorder: (ids) => mutate(() => repository.reorder(ids)),
      remove: async (id) => {
        const removal = await mutate(() => repository.remove(id));
        feedback.show({
          key: `projects:delete:${id}`,
          message: "Проект удалён. Задачи сохранены",
          actionLabel: "Отменить",
          action: () => mutate(() => repository.restore(removal)),
        });
      },
    }),
    [projects, loading, busy, error, reload, mutate, repository, feedback],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useProjects() {
  const context = useContext(Context);
  if (!context) throw new Error("Хранилище проектов недоступно.");
  return context;
}

export const ProjectsScope = Context.Provider;
