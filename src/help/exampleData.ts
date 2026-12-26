import type { CoinOperation, CoinRates } from "../coins/ledger";
import type { Goal } from "../goals/model";
import type { Habit } from "../habits/model";
import type { Task } from "../tasks/model";

export const goalTitle = "Прочитать книгу";
export const goalReward = "Любимый десерт";
export const rewardTitle = "Поход в кино";
export const rates: CoinRates = { low: 5, medium: 10, high: 20 };
export const plan = [
  { title: "Прочитать 20 страниц", difficulty: "low" },
  { title: "Разобрать документы", difficulty: "medium" },
  { title: "Сделать уборку", difficulty: "high" },
] as const;

export function earnings(count: number) {
  return plan
    .slice(0, count)
    .reduce((sum, task) => sum + rates[task.difficulty], 0);
}

export const price = earnings(plan.length);

export type ExampleState = {
  taskCount: number;
  completedCount: number;
  difficultySaved: boolean;
  showReward: boolean;
  purchased: boolean;
};

export function exampleData(today: string, state: ExampleState) {
  const createdAt = today + "T12:00:00";
  const tasks: Task[] = plan.slice(0, state.taskCount).map((item, index) => ({
    id: index + 1,
    title: item.title,
    scheduledDate: today,
    description: "",
    difficulty:
      index === 2 && !state.difficultySaved ? "medium" : item.difficulty,
    completedAt: index < state.completedCount ? createdAt : null,
    sortOrder: index,
    createdAt,
    updatedAt: createdAt,
  }));
  const habits: Habit[] = [];
  const goals: Goal[] = [];
  const purchasedAt = state.purchased ? today + "T13:00:00" : null;
  if (state.showReward)
    goals.push({
      id: 1,
      type: "wish",
      title: rewardTitle,
      price,
      target: 1,
      progress: 0,
      condition: "",
      reward: "",
      purchaseCount: state.purchased ? 1 : 0,
      purchasedAt,
    });
  const history: CoinOperation[] = tasks
    .slice(0, state.completedCount)
    .map((task) => ({
      id: task.id,
      sourceKey: `task:${task.id}`,
      operationKey: `task:${task.id}`,
      sourceType: "task",
      sourceId: task.id,
      sourceDate: null,
      cycle: 1,
      kind: "earn",
      amount: rates[task.difficulty],
      label: task.title,
      createdAt,
      reversesId: null,
    }));
  if (purchasedAt)
    history.push({
      id: history.length + 1,
      sourceKey: "spend:1",
      operationKey: "spend:1",
      sourceType: "spend",
      sourceId: 1,
      sourceDate: null,
      cycle: 1,
      kind: "spend",
      amount: -price,
      label: rewardTitle,
      createdAt: purchasedAt,
      reversesId: null,
    });
  return { tasks, habits, goals, history };
}
