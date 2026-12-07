import type { Task } from "../tasks/model";

export const projectColors = [
  "#4778D9",
  "#7659C7",
  "#A34BB5",
  "#CB527C",
  "#CC5555",
  "#BC7135",
  "#A58A23",
  "#6E9436",
  "#32865C",
  "#2B8B8B",
  "#3B8EBA",
  "#748298",
] as const;
export type ProjectInput = { title: string; color: string };
export type Project = ProjectInput & { id: number; sortOrder: number };
export type ProjectFilter = "all" | number | null;

export function validateProject(input: ProjectInput): ProjectInput {
  const title = input.title.trim();
  if (!title) throw new Error("Введите название проекта.");
  if (!/^#[0-9a-f]{6}$/i.test(input.color))
    throw new Error("Укажите цвет в формате #RRGGBB.");
  return { title, color: input.color.toUpperCase() };
}
export function tasksByProject(
  tasks: readonly Task[],
  project: ProjectFilter,
): Task[] {
  return project === "all"
    ? [...tasks]
    : tasks.filter((task) => (task.projectId ?? null) === project);
}

export function hsvToHex(
  hue: number,
  saturation: number,
  value: number,
): string {
  const channel = (offset: number) => {
    const position = (offset + hue / 60) % 6;
    return Math.round(
      (value -
        value * saturation * Math.max(0, Math.min(position, 4 - position, 1))) *
        255,
    )
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`.toUpperCase();
}
export function hexToHsv(hex: string): [number, number, number] {
  const red = parseInt(hex.slice(1, 3), 16) / 255;
  const green = parseInt(hex.slice(3, 5), 16) / 255;
  const blue = parseInt(hex.slice(5, 7), 16) / 255;
  const maximum = Math.max(red, green, blue),
    minimum = Math.min(red, green, blue);
  const difference = maximum - minimum;
  const hue =
    difference === 0
      ? 0
      : maximum === red
        ? ((green - blue) / difference + 6) % 6
        : maximum === green
          ? (blue - red) / difference + 2
          : (red - green) / difference + 4;
  return [hue * 60, maximum === 0 ? 0 : difference / maximum, maximum];
}
