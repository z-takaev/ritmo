export function twoDigits(value: number) {
  return String(value).padStart(2, "0");
}

export function defaultReminderTime(now: Date) {
  const next = new Date(now.getTime() + 60 * 60 * 1000);
  return [next.getHours(), next.getMinutes()].map(twoDigits).join(":");
}

export function validTimePart(value: string, limit: number) {
  return /^\d{1,2}$/.test(value) && Number(value) < limit;
}

export function stepTimePart(value: string, limit: number, direction: -1 | 1) {
  const current = validTimePart(value, limit) ? Number(value) : 0;
  return twoDigits((current + direction + limit) % limit);
}
