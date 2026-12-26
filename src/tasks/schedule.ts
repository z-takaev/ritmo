import { weekdays } from "../habits/model";
import type { RepeatRule, Task, TaskInput } from "./model";

export type Schedule = {
  mode: "single" | "dates" | "daily" | "weekly";
  dates: string[];
  days: number[];
  end: string | null;
};

export function scheduleFromRule(rule?: RepeatRule): Schedule {
  if (!rule) return { mode: "single", dates: [], days: [], end: null };
  return {
    dates: [],
    mode: rule.weekdays.length === 7 ? "daily" : "weekly",
    days: [...rule.weekdays],
    end: rule.endDate,
  };
}

function ruleFromSchedule(schedule: Schedule): RepeatRule | undefined {
  if (schedule.mode === "weekly" || schedule.mode === "daily")
    return {
      weekdays:
        schedule.mode === "daily"
          ? [0, 1, 2, 3, 4, 5, 6]
          : [...schedule.days].sort(),
      endDate: schedule.end,
    };
}

export const scheduleOptions = [
  { value: "single", label: "Не повторять" },
  { value: "dates", label: "Несколько дат" },
  { value: "daily", label: "Каждый день" },
  { value: "weekly", label: "По дням недели" },
] as const;

export function scheduleLabel(schedule: Schedule) {
  if (schedule.mode === "dates")
    return `Дат выбрано · ${schedule.dates.length}`;
  if (schedule.mode === "weekly" && schedule.days.length) {
    if (schedule.days.length === 7) return "Каждый день";
    return weekdays
      .filter((day) => schedule.days.includes(day.value))
      .map((day) => day.label)
      .join(", ");
  }
  return scheduleOptions.find((item) => item.value === schedule.mode)!.label;
}

// changeRule отсутствует, если серия не меняется. null завершает серию.
export function scheduleInput(
  schedule: Schedule,
  task?: Task,
): Pick<TaskInput, "dates" | "repeat" | "changeRule"> {
  const rule = ruleFromSchedule(schedule);
  const previous =
    task?.seriesRule && ruleFromSchedule(scheduleFromRule(task.seriesRule));
  const changed =
    !!task?.seriesId &&
    !task.completedAt &&
    (rule?.endDate !== previous?.endDate ||
      rule?.weekdays.join(",") !== previous?.weekdays.join(","));
  return {
    dates: schedule.mode === "dates" ? schedule.dates : undefined,
    repeat: task?.seriesId ? undefined : rule,
    changeRule: changed ? (rule ?? null) : undefined,
  };
}
