import type { NavigatorScreenParams } from "@react-navigation/native";
import type { RootTabs } from "./items";

export type RootStackParams = {
  Main: NavigatorScreenParams<RootTabs> | undefined;
  Settings: undefined;
  GoalForm: { goalId?: number } | undefined;
  CoinHistory: undefined;
  CoinSettings: undefined;
  HabitForm: { habitId?: number } | undefined;
  HabitDetail: { habitId: number };
  TaskForm: { taskId?: number; initialDate?: string } | undefined;
};
