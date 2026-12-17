import { isCompleted, isScheduled, type Habit } from "../habits/model";
import type { Task } from "../tasks/model";
import type { CoinOperation, CoinRates } from "./ledger";

export function dayRewards(
  section: "Tasks" | "Habits",
  date: string,
  tasks: readonly Task[],
  habits: readonly Habit[],
  rates: CoinRates,
  history: readonly CoinOperation[],
) {
  const keys = new Set<string>();
  let remaining = 0;
  let total = 0;
  const items =
    section === "Tasks"
      ? tasks.filter((task) => task.scheduledDate === date)
      : habits.filter((habit) => isScheduled(habit, date));
  for (const item of items) {
    total++;
    const key =
      "completedAt" in item
        ? item.completedAt && `task:${item.id}`
        : isCompleted(item, date) && `habit:${item.id}:${date}`;
    if (key) keys.add(key);
    else remaining += item.rewardOverride ?? rates[item.difficulty];
  }
  // Для многоразовой привычки суммируем все отметки, но считаем её одним делом.
  let earned = 0;
  for (const op of history)
    if (
      (op.kind === "earn" || op.kind === "reversal") &&
      keys.has(op.sourceKey)
    )
      earned += op.amount;
  const completed = keys.size;
  return {
    completed,
    total,
    earned,
    available: earned + remaining,
    percent: total ? Math.round((completed / total) * 100) : 0,
  };
}
