import { LoadState } from "../components/ui";
import { useProjects } from "../projects/ProjectsProvider";
import { useTasks } from "./TasksProvider";

export function TaskLoadState() {
  const tasks = useTasks();
  const projects = useProjects();
  return (
    <LoadState
      loading={tasks.loading || projects.loading}
      error={tasks.error || projects.error}
      retry={() => {
        if (tasks.error) void tasks.reload();
        if (projects.error) void projects.reload();
      }}
    />
  );
}
