import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addDays,
  localDate,
  monthDates,
  parseDate,
  shiftCalendarBlock,
  weekDates,
} from "../src/tasks/dates";

test("Месячный календарь показывает полные недели и все даты коротких, длинных и високосных месяцев", () => {
  const february = monthDates("2027-02-15");
  assert.equal(february.length, 4);
  assert.equal(february[0][0], "2027-02-01");
  assert.equal(february[3][6], "2027-02-28");
  const leap = monthDates("2028-02-29").flat();
  assert.ok(leap.includes("2028-02-29"));
  assert.equal(leap.length, 35);
  const august = monthDates("2026-08-31");
  assert.equal(august.length, 6);
  assert.equal(august[0][0], "2026-07-27");
  assert.equal(august[5][6], "2026-09-06");
  const december = monthDates("2026-12-31").flat();
  assert.equal(december[0], "2026-11-30");
  assert.equal(december.at(-1), "2027-01-03");
});

test("Перелистывание выбирает первый день следующего или предыдущего блока из семи дней", () => {
  assert.equal(shiftCalendarBlock("2026-11-29", 1), "2026-11-30");
  assert.equal(shiftCalendarBlock("2026-11-25", 1), "2026-11-30");
  assert.equal(shiftCalendarBlock("2026-11-30", -1), "2026-11-23");
  assert.equal(shiftCalendarBlock("2026-12-31", 1), "2027-01-04");
});

test("Календарь учитывает границы месяца, года и високосные годы", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(localDate(parseDate("2026-11-29")), "2026-11-29");
  assert.deepEqual(weekDates("2026-11-29"), [
    "2026-11-23",
    "2026-11-24",
    "2026-11-25",
    "2026-11-26",
    "2026-11-27",
    "2026-11-28",
    "2026-11-29",
  ]);
  assert.equal(weekDates("2026-11-30")[0], "2026-11-30");
});

test("Некорректные даты отклоняются без автоматического переноса", () => {
  for (const value of [
    "2026-02-29",
    "2026-11-31",
    "2026-00-01",
    "2026-13-01",
    "2026-11-00",
    "29.11.2026",
    "2026-1-01",
    "0000-01-01",
  ]) {
    assert.throws(() => parseDate(value), /дата/);
  }
});

test("Локальная дата не смещается к предыдущему дню UTC и не теряется на переходе летнего времени", () => {
  const previousTimezone = process.env.TZ;
  try {
    process.env.TZ = "Europe/Moscow";
    assert.equal(
      localDate(new Date("2026-11-29T00:30:00+03:00")),
      "2026-11-29",
    );
    process.env.TZ = "America/New_York";
    assert.equal(addDays("2026-03-07", 1), "2026-03-08");
    assert.equal(addDays("2026-03-08", 1), "2026-03-09");
    assert.equal(addDays("2026-11-01", 1), "2026-11-02");
    assert.equal(localDate(parseDate("2026-11-29")), "2026-11-29");
  } finally {
    if (previousTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = previousTimezone;
  }
});
