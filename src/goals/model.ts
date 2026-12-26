import { parseDate } from "../tasks/dates";
export const goalTypeLabels = {
  goal: "Цель",
  reward: "За достижение",
  wish: "За монеты",
};
export const creatableGoalTypes = ["wish", "reward"] as const;
export type GoalType = keyof typeof goalTypeLabels;
export type GoalInput = {
  type: GoalType;
  title: string;
  condition: string;
  reward: string;
  target: number;
  progress: number;
  price: number;
  repeatable?: boolean;
  deadline?: string | null;
};
export type Goal = GoalInput & {
  sortOrder?: number;
  id: number;
  purchaseCount: number;
  purchaseOperationId?: number | null;
  purchasedAt: string | null;
};
export function isAchieved(goal: GoalInput): boolean {
  return goal.type !== "wish" && goal.progress === goal.target;
}
export function isCompletedGoal(goal: Goal): boolean {
  return goal.type === "wish"
    ? !goal.repeatable && (goal.purchasedAt !== null || goal.purchaseCount > 0)
    : isAchieved(goal);
}
export function validateGoal(input: GoalInput): GoalInput {
  if (input.deadline != null) parseDate(input.deadline);
  if (!Object.hasOwn(goalTypeLabels, input.type))
    throw new Error("Выберите тип награды.");
  if (!input.title.trim())
    throw new Error(
      input.type === "wish"
        ? "Введите название награды."
        : "Укажите, что нужно сделать для получения награды.",
    );
  if (!Number.isSafeInteger(input.target) || input.target < 1)
    throw new Error("Целевое значение должно быть целым числом больше нуля.");
  if (
    !Number.isSafeInteger(input.progress) ||
    input.progress < 0 ||
    input.progress > input.target
  )
    throw new Error(
      "Прогресс должен быть целым числом от нуля до целевого значения.",
    );
  if (
    !Number.isSafeInteger(input.price) ||
    input.price < 0 ||
    (input.type === "wish" && input.price === 0)
  )
    throw new Error("Цена награды должна быть целым числом больше нуля.");
  if (input.type === "reward" && !input.reward.trim())
    throw new Error("Введите название награды.");
  return {
    ...input,
    deadline: input.deadline ?? null,
    repeatable: input.type === "wish" && input.repeatable === true,
    title: input.title.trim(),
    condition: input.condition.trim(),
    reward: input.type === "reward" ? input.reward.trim() : "",
    price: input.type === "wish" ? input.price : 0,
    target: input.type === "wish" ? 1 : input.target,
    progress: input.type === "wish" ? 0 : input.progress,
  };
}
