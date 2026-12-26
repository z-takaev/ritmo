import { useState } from "react";
import { Keyboard, LayoutAnimation } from "react-native";
import { DatePicker } from "../components/DatePicker";
import { MatrixOptions } from "../matrix/MatrixOptions";
import type { MatrixGroup } from "../matrix/model";
import { useReducedNavigationMotion } from "../navigation/motion";
import { ProjectOptions } from "../projects/ProjectPicker";
import { useProjects } from "../projects/ProjectsProvider";
import { useSettings } from "../settings/SettingsProvider";
import { DifficultyPicker } from "./DifficultyPicker";
import type { Difficulty, Task } from "./model";
import { scheduleFromRule, type Schedule } from "./schedule";
import type { TaskFormFields } from "./taskForm";
import { TaskParameters, type TaskPicker } from "./TaskParameters";
import { TaskSchedule } from "./TaskSchedule";

export type ParameterPreview = {
  picker?: TaskPicker;
  schedule?: Schedule;
  reminder?: string;
  difficulty?: Difficulty;
  date?: string | null;
  projectId?: number;
  matrix?: MatrixGroup;
};

type Props = {
  fields: TaskFormFields;
  task?: Task;
  preview?: ParameterPreview;
  disabled: boolean;
  onChange: (changes: Partial<TaskFormFields>) => void;
  onReminder: () => void;
};

export function TaskParameterEditor({
  fields,
  task,
  preview,
  disabled,
  onChange,
  onReminder,
}: Props) {
  const {
    matrixQuadrant,
    projectId,
    reminderTime,
    date,
    schedule,
    difficulty,
  } = fields;
  const { projects } = useProjects();
  const displayedDate = preview?.date === undefined ? date : preview.date;
  const [difficultyChosen, setDifficultyChosen] = useState(false);
  const selectedProject = projects.find(
    (item) => item.id === (preview?.projectId || projectId),
  );
  const settings = useSettings();
  const matrixVisible =
    settings.bottomTabs.includes("Matrix") ||
    settings.sideMenu.includes("Matrix");
  const [draftPicker, setPicker] = useState<TaskPicker | null>(null);
  const picker = preview?.picker ?? draftPicker;
  const reducedMotion = useReducedNavigationMotion();
  function changePicker(next: TaskPicker | null) {
    if (picker === next) return;
    if (!reducedMotion) {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(180, "easeInEaseOut", "opacity"),
      );
    }
    setPicker(next);
  }
  function togglePicker(next: TaskPicker) {
    Keyboard.dismiss();
    changePicker(picker === next ? null : next);
  }

  return (
    <TaskParameters
      date={displayedDate}
      difficultyChosen={!!preview?.difficulty || !!task || difficultyChosen}
      schedule={preview?.schedule ?? schedule}
      reminder={preview?.reminder ?? reminderTime}
      difficulty={preview?.difficulty ?? difficulty}
      project={selectedProject}
      matrix={preview?.matrix ?? matrixQuadrant}
      matrixVisible={matrixVisible}
      completed={!!task?.completedAt}
      disabled={disabled}
      picker={picker}
      onToggle={togglePicker}
      onReminder={() => {
        changePicker(null);
        onReminder();
      }}
    >
      {picker === "matrix" && matrixVisible && (
        <MatrixOptions
          value={matrixQuadrant}
          disabled={disabled}
          onChange={(value) => {
            onChange({ matrixQuadrant: value });
            changePicker(null);
          }}
        />
      )}
      {picker === "project" && (
        <ProjectOptions
          value={projectId}
          disabled={disabled}
          onChange={(value) => {
            if (value !== "all") onChange({ projectId: value });
            changePicker(null);
          }}
        />
      )}
      {picker === "date" && (
        <DatePicker
          value={displayedDate}
          disabled={disabled}
          onSelect={(value) => {
            if (value) onChange({ date: value });
            else
              onChange({
                date: null,
                reminderTime: null,
                schedule: task?.seriesId ? schedule : scheduleFromRule(),
              });
            changePicker(null);
          }}
        />
      )}
      {picker === "difficulty" && (
        <DifficultyPicker
          reward={fields.reward}
          value={difficulty}
          disabled={disabled}
          onChange={(value) => {
            onChange({ difficulty: value });
            setDifficultyChosen(true);
            changePicker(null);
          }}
        />
      )}
      {picker === "repeat" && !task?.completedAt && (
        <TaskSchedule
          value={displayedDate}
          schedule={preview?.schedule ?? schedule}
          onChange={(schedule) => onChange({ schedule })}
          disabled={disabled}
          editing={!!task}
          onDate={(value, close) => {
            onChange(
              value ? { date: value } : { date: value, reminderTime: null },
            );
            if (close) changePicker(null);
          }}
        />
      )}
    </TaskParameters>
  );
}
