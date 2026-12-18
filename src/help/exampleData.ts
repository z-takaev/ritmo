import type { CoinOperation } from "../coins/ledger";
import type { Goal } from "../goals/model";
import type { Habit } from "../habits/model";
import { addDays } from "../tasks/dates";
import type { Task } from "../tasks/model";

export const taskTitle = "Прочитать 20 страниц";
export const habitTitle = "Утренняя зарядка";
export const goalTitle = "Прочитать книгу";
export const goalReward = "Любимый десерт";
export const rewardTitle = "Поход в кино";

export type ExampleState = {
  showTask: boolean;
  completed: boolean;
  days: number;
  showReward: boolean;
  purchased: boolean;
  showGoal: boolean;
};

export function exampleData(
  today: string,
  { showTask, completed, days, showReward, purchased, showGoal }: ExampleState,
) {
  const taskDate = days > 0 ? addDays(today, -days) : today;
  const createdAt = taskDate + "T12:00:00";
  const tasks: Task[] = showTask
    ? [
        {
          id: 1,
          title: taskTitle,
          scheduledDate: taskDate,
          description: "",
          difficulty: "medium",
          completedAt: completed ? createdAt : null,
          sortOrder: 0,
          createdAt,
          updatedAt: createdAt,
        },
      ]
    : [];
  const start = addDays(today, -Math.max(0, days - 1));
  const habits: Habit[] =
    days < 0
      ? []
      : [
          {
            id: 1,
            title: habitTitle,
            difficulty: "medium",
            rewardOverride: null,
            createdDate: start,
            schedules: [
              { effectiveFrom: start, weekdays: [1, 2, 3, 4, 5, 6, 0] },
            ],
            marks: Array.from({ length: days }, (_, i) => ({
              date: addDays(start, i),
              completed: true,
            })),
          },
        ];
  const goals: Goal[] = [];
  if (showGoal)
    goals.push({
      id: 1,
      type: "reward",
      title: goalTitle,
      price: 0,
      target: 1,
      progress: 0,
      condition: "",
      reward: goalReward,
      purchaseCount: 0,
      purchasedAt: null,
    });
  if (showReward)
    goals.push({
      id: 2,
      type: "wish",
      title: rewardTitle,
      price: 100,
      target: 1,
      progress: 0,
      condition: "",
      reward: "",
      purchaseCount: purchased ? 1 : 0,
      purchasedAt: purchased ? today + "T13:00:00" : null,
    });
  const history: CoinOperation[] = [];
  function earned(date: string, habit: boolean) {
    const sourceKey = habit ? "habit:1:" + date : "task:1";
    history.push({
      id: history.length + 1,
      sourceKey,
      operationKey: sourceKey,
      sourceType: habit ? "habit" : "task",
      sourceId: 1,
      sourceDate: habit ? date : null,
      cycle: 1,
      kind: "earn",
      amount: 10,
      label: habit ? habitTitle : taskTitle,
      createdAt: date + "T12:00:00",
      reversesId: null,
    });
  }
  if (completed) earned(taskDate, false);
  for (const mark of habits[0]?.marks ?? []) earned(mark.date, true);
  return { tasks, habits, goals, history };
}
