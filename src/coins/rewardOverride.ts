// Пустое поле оставляет тариф сложности, ноль явно отключает начисление.
export function parseRewardOverride(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  if (!/^\d+$/.test(value))
    throw new Error("Награда должна быть целым неотрицательным числом.");
  return Number(value);
}
