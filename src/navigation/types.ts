import type { NavigatorScreenParams } from "@react-navigation/native";
import type { RootTabs } from "./items";

export type RootStackParams = {
  Main: NavigatorScreenParams<RootTabs> | undefined;
  Search: undefined;
  Notifications: undefined;
  Settings: undefined;
  About: undefined;
  Onboarding: { replay?: boolean } | undefined;
  AddMode: undefined;
  GoalForm: { goalId?: number } | undefined;
  CoinHistory: undefined;
  CoinSettings: undefined;
  HabitForm: { habitId?: number; startDictation?: boolean } | undefined;
  HabitDetail: { habitId: number };
  ProjectDetail: { projectId: number };
  ProjectForm: { projectId?: number } | undefined;
  TaskForm:
    | {
        taskId?: number;
        initialDate?: string;
        startDictation?: boolean;
        projectId?: number | null;
      }
    | undefined;
};
