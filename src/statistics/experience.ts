import type { Difficulty } from "../tasks/model";

export const experience: Record<Difficulty, number> = {
  low: 5,
  medium: 10,
  high: 20,
};

export function levelProgress(total: number) {
  let level = 1;
  let required = 100;
  let earned = total;
  while (required < 500 && earned >= required) {
    earned -= required;
    required += 50;
    level++;
  }
  level += Math.floor(earned / required);
  earned %= required;
  return { level, earned, required, remaining: required - earned };
}
