// Дата планирования — локальный календарный день, а не момент времени UTC.
export function localDate(date = new Date()): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Некорректная дата.');
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  if (year < 1 || localDate(date) !== value)
    throw new Error('Некорректная дата.');
  return date;
}

export function addDays(value: string, days: number): string {
  const date = parseDate(value);
  date.setDate(date.getDate() + days);
  return localDate(date);
}

export function weekDates(selectedDate: string): string[] {
  const day = parseDate(selectedDate).getDay();
  const monday = addDays(selectedDate, -((day + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' },
): string {
  return parseDate(value).toLocaleDateString('ru-RU', options);
}

export function shiftCalendarBlock(
  selectedDate: string,
  direction: -1 | 1,
): string {
  return addDays(weekDates(selectedDate)[0], direction * 7);
}
