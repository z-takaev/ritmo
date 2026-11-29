import { localDate, parseDate } from "../tasks/dates";
import { inTransaction } from "../database/transaction";
import { award, reverse } from "../coins/ledger";
import type { TaskConnection, TaskDatabase } from "../tasks/repository";
import {
  isScheduled,
  validateHabit,
  type Habit,
  type HabitInput,
} from "./model";

type HabitRow = Omit<Habit, "schedules" | "marks"> & {
  deletedAt: string | null;
};
type ScheduleRow = { habitId: number; effectiveFrom: string; weekdays: string };
type MarkRow = { habitId: number; date: string; completed: number };

export async function readHabits(
  connection: TaskConnection,
  id?: number,
  includeDeleted = false,
): Promise<(Habit & { deletedAt: string | null })[]> {
  const where =
    (includeDeleted ? " WHERE 1 = 1" : " WHERE deleted_at IS NULL") +
    (id === undefined ? "" : " AND id = ?");
  const args = id === undefined ? [] : [id];
  const habits = await connection.getAllAsync<HabitRow>(
    `SELECT id, title, difficulty, reward_override AS rewardOverride,
    created_date AS createdDate, deleted_at AS deletedAt FROM habits${where} ORDER BY sort_order, id`,
    ...args,
  );
  const schedules = await connection.getAllAsync<ScheduleRow>(
    `SELECT habit_id AS habitId, effective_from AS effectiveFrom, weekdays
    FROM habit_schedules JOIN habits ON habits.id = habit_schedules.habit_id${where} ORDER BY effective_from`,
    ...args,
  );
  const marks = await connection.getAllAsync<MarkRow>(
    `SELECT habit_id AS habitId, date, completed FROM habit_marks JOIN habits ON habits.id = habit_marks.habit_id${where} ORDER BY date`,
    ...args,
  );
  const schedulesByHabit = new Map<number, Habit["schedules"]>();
  for (const row of schedules) {
    const group = schedulesByHabit.get(row.habitId) ?? [];
    group.push({
      effectiveFrom: row.effectiveFrom,
      weekdays: JSON.parse(row.weekdays) as number[],
    });
    schedulesByHabit.set(row.habitId, group);
  }
  const marksByHabit = new Map<number, Habit["marks"]>();
  for (const row of marks) {
    const group = marksByHabit.get(row.habitId) ?? [];
    group.push({ date: row.date, completed: row.completed === 1 });
    marksByHabit.set(row.habitId, group);
  }
  return habits.map((habit) => ({
    ...habit,
    schedules: schedulesByHabit.get(habit.id) ?? [],
    marks: marksByHabit.get(habit.id) ?? [],
  }));
}

export class HabitRepository {
  constructor(private readonly database: TaskDatabase) {}
  list(): Promise<Habit[]> {
    return readHabits(this.database);
  }

  async create(input: HabitInput, today = localDate()): Promise<void> {
    const habit = validateHabit(input);
    parseDate(today);
    await inTransaction(this.database, async (transaction) => {
      const now = new Date().toISOString();
      const rows = await transaction.getAllAsync<{ id: number }>(
        `INSERT INTO habits
        (title, difficulty, reward_override, created_date, created_at, updated_at, sort_order)
        SELECT ?, ?, ?, ?, ?, ?, COALESCE(MAX(sort_order), -1) + 1 FROM habits RETURNING id`,
        habit.title,
        habit.difficulty,
        habit.rewardOverride,
        today,
        now,
        now,
      );
      await transaction.runAsync(
        "INSERT INTO habit_schedules (habit_id, effective_from, weekdays) VALUES (?, ?, ?)",
        rows[0].id,
        "0001-01-01",
        JSON.stringify(habit.weekdays),
      );
    });
  }
  async update(
    id: number,
    input: HabitInput,
    effectiveFrom: string,
    today = localDate(),
  ): Promise<void> {
    const habit = validateHabit(input);
    parseDate(effectiveFrom);
    if (effectiveFrom < today)
      throw new Error("Нельзя переписать прошлое расписание.");
    await inTransaction(this.database, async (transaction) => {
      const existing = (await readHabits(transaction, id))[0];
      if (!existing) throw new Error("Привычка недоступна для изменения.");
      await transaction.runAsync(
        "UPDATE habits SET title = ?, difficulty = ?, reward_override = ?, updated_at = ? WHERE id = ?",
        habit.title,
        habit.difficulty,
        habit.rewardOverride,
        new Date().toISOString(),
        id,
      );
      await transaction.runAsync(
        `INSERT INTO habit_schedules (habit_id, effective_from, weekdays) VALUES (?, ?, ?)
        ON CONFLICT(habit_id, effective_from) DO UPDATE SET weekdays = excluded.weekdays`,
        id,
        effectiveFrom,
        JSON.stringify(habit.weekdays),
      );
    });
  }
  async setCompleted(
    id: number,
    date: string,
    completed: boolean,
    today = localDate(),
  ): Promise<boolean> {
    parseDate(date);
    if (date > today) throw new Error("Будущую дату отметить нельзя.");
    let changed = false;
    await inTransaction(this.database, async (transaction) => {
      const habit = (await readHabits(transaction, id))[0];
      if (!habit) throw new Error("Привычка недоступна для отметки.");
      if (!isScheduled(habit, date))
        throw new Error("Привычка не запланирована на эту дату.");
      const now = new Date().toISOString();
      const result = completed
        ? await transaction.runAsync(
            `INSERT INTO habit_marks (habit_id, date, completed, updated_at) VALUES (?, ?, 1, ?)
        ON CONFLICT(habit_id, date) DO UPDATE SET completed = 1, updated_at = excluded.updated_at WHERE habit_marks.completed = 0`,
            id,
            date,
            now,
          )
        : await transaction.runAsync(
            "UPDATE habit_marks SET completed = 0, updated_at = ? WHERE habit_id = ? AND date = ? AND completed = 1",
            now,
            id,
            date,
          );
      changed = result.changes > 0;
      if (changed) {
        const source = { type: "habit" as const, id, date, label: habit.title };
        if (completed)
          await award(
            transaction,
            source,
            habit.difficulty,
            habit.rewardOverride,
          );
        else await reverse(transaction, source);
      }
    });
    return changed;
  }
  async remove(id: number): Promise<void> {
    await inTransaction(this.database, (transaction) =>
      transaction.runAsync(
        "UPDATE habits SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
        new Date().toISOString(),
        new Date().toISOString(),
        id,
      ),
    );
  }

  async reorder(ids: readonly number[]): Promise<void> {
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1)
    )
      throw new Error("Некорректный порядок привычек.");
    await inTransaction(this.database, async (transaction) => {
      const rows = await transaction.getAllAsync<{
        id: number;
        position: number;
      }>(
        "SELECT id, sort_order AS position FROM habits WHERE deleted_at IS NULL ORDER BY sort_order, id",
      );
      const selected = new Set(ids);
      const slots = rows.filter((row) => selected.has(row.id));
      if (slots.length !== ids.length)
        throw new Error("Список привычек изменился. Повторите попытку.");
      for (let index = 0; index < ids.length; index++)
        await transaction.runAsync(
          "UPDATE habits SET sort_order = ? WHERE id = ?",
          slots[index].position,
          ids[index],
        );
    });
  }
}
