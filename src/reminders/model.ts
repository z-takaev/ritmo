import { parseDate } from "../tasks/dates";
import type { Task } from "../tasks/model";
export type ReminderTask = Pick<
  Task,
  "seriesId" | "id" | "title" | "completedAt" | "scheduledDate" | "reminderTime"
>;
export type Reminder = { identifier: string; title: string; timestamp: number };
export function reminderTimestamp(date: string, time: string): number {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw new Error("Укажите время в формате ЧЧ:ММ.");
  const value = parseDate(date);
  const [hour, minute] = time.split(":").map(Number);
  value.setHours(hour, minute, 0, 0);
  if (value.getHours() !== hour || value.getMinutes() !== minute)
    throw new Error("Это время недоступно в выбранную дату.");
  return value.getTime();
}
export function desiredReminders(
  tasks: readonly ReminderTask[],
  now = Date.now(),
): Reminder[] {
  const reminders = tasks.flatMap((task) => {
    if (task.completedAt || !task.scheduledDate || !task.reminderTime)
      return [];
    const timestamp = reminderTimestamp(task.scheduledDate, task.reminderTime);
    return timestamp > now
      ? [
          {
            identifier: `ritmo:task:${task.id}`,
            title: task.title,
            timestamp,
            seriesId: task.seriesId,
          },
        ]
      : [];
  });
  // Просмотр дальнего месяца не должен заполнять очередь Android.
  const scheduled = new Map<number, number>();
  return reminders
    .sort((a, b) => a.timestamp - b.timestamp)
    .filter((item) => {
      if (!item.seriesId) return true;
      const count = scheduled.get(item.seriesId) ?? 0;
      scheduled.set(item.seriesId, count + 1);
      return count < 35;
    })
    .map(({ identifier, title, timestamp }) => ({
      identifier,
      title,
      timestamp,
    }));
}
export interface ReminderAdapter {
  list(): Promise<Reminder[]>;
  cancel(identifier: string): Promise<void>;
  schedule(reminder: Reminder): Promise<void>;
  permitted(): Promise<boolean>;
}
export async function reconcileReminders(
  adapter: ReminderAdapter,
  desired: readonly Reminder[],
): Promise<void> {
  const scheduled = (await adapter.list()).filter((reminder) =>
    reminder.identifier.startsWith("ritmo:task:"),
  );
  const same = (a: Reminder, b: Reminder) =>
    a.identifier === b.identifier &&
    a.timestamp === b.timestamp &&
    a.title === b.title;
  for (const reminder of scheduled)
    if (!desired.some((candidate) => same(reminder, candidate)))
      await adapter.cancel(reminder.identifier);
  const missing = desired.filter(
    (reminder) => !scheduled.some((candidate) => same(reminder, candidate)),
  );
  if (desired.length && !(await adapter.permitted()))
    throw new Error(
      "Уведомления запрещены. Разрешите их в настройках Android.",
    );
  for (const reminder of missing) await adapter.schedule(reminder);
}
