export type RootStackParams = {
  Main: undefined;
  Settings: undefined;
  GoalForm: { goalId?: number } | undefined;
  AllTasks: undefined;
  CoinHistory: undefined;
  CoinSettings: undefined;
  HabitForm: { habitId?: number } | undefined;
  HabitDetail: { habitId: number };
  TaskForm: { taskId?: number; initialDate?: string } | undefined;
};
