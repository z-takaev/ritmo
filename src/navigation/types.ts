import type { MatrixGroup } from "../matrix/model";
import type { NavigatorScreenParams } from "@react-navigation/native";
import type { RootTabs } from "./items";

export type RootStackParams = {
  Main: NavigatorScreenParams<RootTabs> | undefined;
  Search: undefined;
  Notifications: undefined;
  Settings: undefined;
  Welcome: { replay: true } | undefined;
  About: undefined;
  AddMode: undefined;
  GoalForm: { goalId?: number } | undefined;
  MatrixMove: { taskId: number };
  CoinHistory: undefined;
  CoinSettings: undefined;
  HabitForm: { habitId?: number; startDictation?: boolean } | undefined;
  HabitDetail: { habitId: number };
  ProjectDetail: { projectId: number };
  ProjectForm: { projectId?: number } | undefined;
  TaskForm:
    | {
        taskId?: number;
        initialDate?: string | null;
        matrixQuadrant?: MatrixGroup;
        startDictation?: boolean;
        projectId?: number | null;
      }
    | undefined;
};
