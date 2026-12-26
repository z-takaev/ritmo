import { earnings, goalReward, goalTitle, plan, rates } from "./exampleData";
import {
  completionTimes,
  purchaseTiming,
  ratesTiming,
  optionsTiming,
  swipeTiming,
  voiceTiming,
  type GuideExample,
} from "./guides";
import { addDays, weekDates } from "../tasks/dates";
import type { Task, ChecklistItem } from "../tasks/model";
import { weekdays, type Habit } from "../habits/model";
import type { Goal } from "../goals/model";
import type { MatrixQuadrant } from "../matrix/model";
import { projectColors } from "../projects/model";
import type { Schedule } from "../tasks/schedule";
import type { TaskPicker } from "../tasks/TaskParameters";

export const vacation = {
  id: 1,
  title: "Отпуск",
  color: projectColors[2],
  sortOrder: 0,
};
const pickup = "Забрать заказ";
const taskNames = {
  calendar: "Запись к врачу",
  weekly: "Полить цветы",
  dates: "Занятие с тренером",
  taskOptions: "Собрать чемодан",
  voice: "Купить хлеб",
  custom: "Написать отчёт",
  projectTask: "Купить билеты",
  projectPlan: "Забронировать жильё",
  assign: "Сдать отчёт",
};
const afterTasks = earnings(plan.length);
const customAmount = 35;
const beforePurchase = afterTasks + customAmount;
const coinPrize = "Кофе в кафе";
const coffeePrice = 30;

const packingList: ChecklistItem[] = [
  { id: "a", title: "Паспорт", completed: false },
  { id: "b", title: "Зарядка", completed: false },
];
const packingDetails = {
  description: "Ручная кладь до 10 кг",
  reminderTime: "18:30",
  difficulty: "high",
  checklist: packingList,
  rewardOverride: 25,
} as const;
type Panel = "menu" | "task" | "habit" | "goal" | "project" | "mode";
type Section =
  | "Tasks"
  | "Calendar"
  | "Habits"
  | "Goals"
  | "Projects"
  | "projectDetail"
  | "AllTasks"
  | "Matrix"
  | "Settings"
  | "CoinSettings"
  | "history";
function sectionFor(id: GuideExample["id"], time: number): Section {
  switch (id) {
    case "monthView":
    case "calendar":
      return "Calendar";
    case "schedule":
    case "streak":
    case "history":
      return time >= 1200 ? "history" : "Habits";
    case "habitNew":
    case "habitMultiple":
    case "habitMarks":
      return "Habits";
    case "rates":
      if (time < ratesTiming.settings + 300) return "Tasks";
      return time < ratesTiming.rewards + 300 ? "Settings" : "CoinSettings";
    case "rewardKinds":
    case "coinReward":
    case "earnReward":
      return "Goals";
    case "projectPlan":
      return time >= 1200 ? "projectDetail" : "Projects";
    case "projectNew":
      return "Projects";
    case "capture":
    case "projectDates":
    case "projectTask":
    case "projectFilter":
    case "move":
    case "weekly":
    case "dates":
      return "AllTasks";
    case "assign":
    case "urgent":
    case "delegateTask":
    case "reviewTask":
    case "quadrants":
    case "matrixDrag":
      return "Matrix";
    default:
      return "Tasks";
  }
}

export function matrixHighlight(
  id: GuideExample["id"],
  time: number,
): MatrixQuadrant | undefined {
  switch (id) {
    case "urgent":
      return time >= 900 ? "do" : undefined;
    case "assign":
      return time >= 6000 ? "plan" : undefined;
    case "delegateTask":
      return time >= 900 ? "delegate" : undefined;
    case "reviewTask":
      return time >= 900 ? "review" : undefined;
    case "quadrants":
      if (time < 700) return undefined;
      if (time < 2600) return "do";
      if (time < 4500) return "plan";
      if (time < 6400) return "delegate";
      return "review";
  }
}

export function swipeFrame(time: number) {
  const { start, revealed, finish } = swipeTiming;
  const progress = (time - start) / (revealed - start);
  return {
    swipe: time >= finish ? 0 : Math.max(0, Math.min(1, progress)),
    touch: time >= start - 300 && time < revealed,
  };
}

function typingAt(time: number) {
  return (text: string, start: number, speed = 70) =>
    text.slice(0, Math.max(0, Math.floor((time - start) / speed)));
}

function panelAt(time: number) {
  return (name: Panel, from: number, to: number) =>
    time >= from && time < to ? { name, from, to } : null;
}

export function guideFrame(
  id: GuideExample["id"],
  time: number,
  today: string,
) {
  const t = time;
  const nextMonth = addDays(today.slice(0, 8) + "01", 32).slice(0, 8);
  const tomorrow = addDays(today, 1);
  const section = sectionFor(id, t);
  const tasks: Task[] = [];
  let editTaskId: number | undefined;
  const task = (title: string, fields: Partial<Task> = {}) =>
    tasks.push({
      id: tasks.length + 1,
      title,
      scheduledDate: today,
      description: "",
      difficulty: "medium",
      sortOrder: tasks.length,
      completedAt: null,
      createdAt: today + "T08:00:00",
      updatedAt: today + "T08:00:00",
      ...fields,
    });
  const type = typingAt(t);
  const savedAt = {
    calendar: 5000,
    weekly: 6300,
    dates: 6600,
    taskOptions: optionsTiming.save + 300,
    voice: voiceTiming.save + 300,
    custom: 4600,
  };
  const panel = panelAt(t);
  let form: ReturnType<typeof panel> = null;
  let picker: TaskPicker | undefined;
  let schedule: Schedule | undefined;
  let date: string | null | undefined;
  let balance = 0;
  const checklist: ChecklistItem[] = [];
  let calendarDate = nextMonth + (t < 1200 ? "01" : "18");
  const projectSelected =
    id === "projectPlan" || (id === "projectTask" && t >= 3600);
  const showProjects =
    id === "projectPlan" ||
    id === "projectDates" ||
    id === "projectTask" ||
    id === "projectFilter" ||
    (id === "projectNew" && t >= 4650);
  const options = id === "taskOptions";
  const high = options && t >= optionsTiming.high + 300;
  const expanded = options && t >= optionsTiming.more + 300;
  const showTime =
    options &&
    t >= optionsTiming.reminder + 300 &&
    t < optionsTiming.confirm + 300;
  const voice =
    id === "voice" &&
    t >= voiceTiming.chooseVoice + 300 &&
    t < voiceTiming.chooseText + 300;
  let title = id in taskNames ? taskNames[id as keyof typeof taskNames] : "";
  if (id in savedAt) {
    const end = savedAt[id as keyof typeof savedAt];
    form = panel(
      "task",
      id === "calendar" ? 2500 : id === "voice" ? voiceTiming.dictate + 300 : 0,
      end,
    );
    if (id === "voice") {
      form =
        panel(
          "mode",
          voiceTiming.open + voiceTiming.hold,
          voiceTiming.chooseVoice + 300,
        ) ??
        panel(
          "mode",
          voiceTiming.reopen + voiceTiming.hold,
          voiceTiming.chooseText + 300,
        ) ??
        form;
    }
    if (id === "calendar") date = calendarDate;
    if (id === "weekly" || id === "dates") {
      if (id === "weekly") date = weekDates(addDays(today, 7))[2];
      if (t >= 1200) picker = "repeat";
      if (id === "weekly" && t >= 2250) {
        const days = t < 3400 ? [3] : t < 4550 ? [1, 3] : [1, 3, 5];

        schedule = { mode: "weekly", days, dates: [], end: null };
      }
      if (id === "dates") {
        date = nextMonth + "08";
        if (t >= 2300)
          schedule = {
            mode: "dates",
            dates: [
              date,
              ...(t >= 3900 ? [nextMonth + "15"] : []),
              ...(t >= 5200 ? [nextMonth + "22"] : []),
            ],
            days: [],
            end: null,
          };
      }
    }
    if (options) {
      date = today;
      if (t >= optionsTiming.date + 300 && t < optionsTiming.today + 300)
        picker = "date";
      if (t >= optionsTiming.difficulty + 300 && !high) picker = "difficulty";
      packingList.forEach((item, index) => {
        const start =
          (index === 0 ? optionsTiming.firstItem : optionsTiming.secondItem) +
          300;
        if (t >= start)
          checklist.push({ ...item, title: type(item.title, start) });
      });
    }
    if (form && options) {
      editTaskId = 1;
      task(title);
    }
    if (id === "custom") balance = t >= 5700 ? beforePurchase : afterTasks;
    if (t >= end) {
      for (const scheduledDate of schedule?.mode === "dates"
        ? schedule.dates
        : [date ?? today]) {
        task(title, {
          scheduledDate,
          completedAt:
            id === "custom" && t >= 5700 ? today + "T12:00:00" : null,
          ...(schedule?.mode === "weekly" && {
            seriesId: 1,
            seriesRule: { weekdays: schedule.days, endDate: null },
            occurrenceDate: scheduledDate,
          }),
          checklist,
          difficulty: high ? "high" : "medium",
          projectId: null,
          reminderTime: null,
          rewardOverride: id === "custom" ? customAmount : null,
          matrixQuadrant: null,
          ...(options && packingDetails),
        });
      }
    }
  }
  if (id === "todayTask") {
    date = today;
    title = type(taskNames.taskOptions, 1400);
    form = panel("task", 1100, 3600);
    if (t >= 3600) task(taskNames.taskOptions);
  }
  if (id === "capture" || id === "monthView") {
    // Обе даты видны в одном месяце, в том числе на границе года.
    const otherDay = addDays(today, Number(today.slice(-2)) > 7 ? -7 : 7);
    task(taskNames.taskOptions, packingDetails);
    task(pickup);
    task("Купить билеты", { scheduledDate: otherDay });
    task("Выбрать экскурсию", { scheduledDate: null });
    if (id === "capture") {
      date = null;
      title = type("Скачать карту", 4400);
      form = panel("task", 4200, 6400);
    } else calendarDate = t < 2200 ? otherDay : today;
    if (id === "monthView" || t >= 6400)
      task("Скачать карту", { scheduledDate: null });
  }
  if (id === "projectNew") form = panel("project", 1100, 4650);
  if (
    id === "projectPlan" ||
    id === "projectTask" ||
    id === "projectDates" ||
    id === "projectFilter"
  ) {
    const ticketsAssigned =
      id === "projectTask" ? t >= 4950 : id !== "projectPlan";
    task(taskNames.projectTask, {
      projectId: ticketsAssigned ? vacation.id : null,
    });
    if (id !== "projectPlan" || t >= 5200) {
      const moved =
        id === "projectFilter" || (id === "projectDates" && t >= 5300);
      task(taskNames.projectPlan, {
        projectId: vacation.id,
        scheduledDate: moved ? tomorrow : today,
      });
    }
    if (id === "projectPlan") {
      form = panel("task", 2600, 5200);
      title = type(taskNames.projectPlan, 2850);
      date = today;
    } else if (id === "projectTask") {
      form = panel("task", 1100, 4950);
      if (form) editTaskId = 1;
      if (t >= 2300 && !projectSelected) picker = "project";
    } else if (id === "projectDates") {
      form = panel("task", 1200, 5300);
      if (form) editTaskId = 2;
      title = taskNames.projectPlan;
      if (t >= 2500 && t < 3950) picker = "date";
      date = t >= 3950 ? tomorrow : today;
    } else task(pickup);
  }
  if (id === "move")
    task(taskNames.taskOptions, {
      scheduledDate: t < swipeTiming.finish ? today : tomorrow,
      ...packingDetails,
    });
  if (id === "restore" && (t < swipeTiming.finish || t >= 4800))
    task("Купить билеты");
  if (id === "sort") {
    task(taskNames.taskOptions, {
      ...packingDetails,
    });
    task(pickup);
    if (t >= 3000) tasks.reverse();
  }
  if (section === "Matrix") {
    if (id === "assign") {
      form = panel("task", 1200, 6000);
      if (form) editTaskId = 1;
      if (t >= 2700 && t < 4400) picker = "matrix";
    }
    task(taskNames.assign, {
      scheduledDate: addDays(today, 7),
      matrixQuadrant:
        id === "assign" && t < 6000
          ? null
          : id === "matrixDrag" && t >= 3000
            ? "do"
            : "plan",
    });
    task("Оплатить счёт", { matrixQuadrant: "do" });
    task("Принять посылку", { matrixQuadrant: "delegate" });
    task("Листать ленту", { matrixQuadrant: "review", scheduledDate: null });
  }

  const reading = readingExample(id, t, today, section);
  const reward = rewardExample(id, t, today);
  if (id === "difficulty" || id === "rates") {
    const completed =
      id === "rates"
        ? plan.length
        : completionTimes.filter((at) => t >= at + 300).length;
    balance = earnings(completed);
    if (section === "Tasks") {
      plan.forEach(({ title, difficulty }, index) =>
        task(title, {
          difficulty,
          completedAt: index < completed ? today + "T12:00:00" : null,
        }),
      );
    }
    if (id === "rates")
      form = panel("menu", ratesTiming.menu + 300, ratesTiming.settings + 300);
  }
  const scroll =
    id === "dates" && schedule
      ? t >= 3100
        ? 900
        : 0
      : expanded
        ? t >= optionsTiming.firstItem - 500
          ? 900 + checklist.length * 100
          : 185
        : id === "custom" && t >= 1200
          ? 900
          : 0;
  return {
    section,
    editTaskId,
    editHabitId: reading.editHabitId,
    form: form ?? reading.form ?? reward.form,
    tasks,
    habits: reading.habits,
    goals: reward.goals,
    balance: reward.balance ?? reading.balance ?? balance,
    calendarDate,
    previewCoins:
      section !== "Settings"
        ? undefined
        : t < ratesTiming.scroll
          ? ("top" as const)
          : t < ratesTiming.scroll + 1000
            ? ("scroll" as const)
            : ("focus" as const),
    showCalendarList: id === "monthView" && t >= 2700,
    showProjects,
    voice,
    previewTime: showTime
      ? t >= optionsTiming.minutes + 300
        ? packingDetails.reminderTime
        : "18:00"
      : undefined,
    taskDraft: {
      recording:
        voice && t >= voiceTiming.dictate + 300 && t < voiceTiming.stop + 300,
      title:
        id === "calendar"
          ? type(title, 2800)
          : id === "voice"
            ? t < voiceTiming.dictate + 850
              ? ""
              : t < voiceTiming.dictate + 1550
                ? "Купить"
                : title
            : title,
      picker,
      schedule,
      date,
      scroll,
      checklist,
      expanded: expanded || (id === "custom" && t >= 1150),
      description: options
        ? type(packingDetails.description, optionsTiming.more + 450, 72)
        : undefined,
      reminder:
        options && t >= optionsTiming.confirm + 300
          ? packingDetails.reminderTime
          : undefined,
      difficulty: high ? ("high" as const) : undefined,
      reward: options
        ? type(
            String(packingDetails.rewardOverride),
            optionsTiming.amount + 300,
            225,
          )
        : id === "custom"
          ? type(String(customAmount), 2750, 220)
          : undefined,
      projectId: projectSelected ? vacation.id : undefined,
      matrix: id === "assign" && t >= 4400 ? ("plan" as const) : undefined,
    },
    goalDraft: reward.goalDraft,
    habitDraft: reading.habitDraft,
    habitDate: reading.habitDate,
    projectDraft: {
      title: type(vacation.title, 1450),
      color: t >= 3300 ? vacation.color : projectColors[0],
    },
    filter: {
      filter:
        id === "capture" && t >= 1250 && t < 2800
          ? ("upcoming" as const)
          : ("all" as const),
      project:
        id === "projectFilter" && t >= 2300 && t < 5500 ? 1 : ("all" as const),
      expanded:
        id === "projectFilter" &&
        ((t >= 1150 && t < 2300) || (t >= 4300 && t < 5500)),
    },
    showUndo: id === "restore" && t >= swipeTiming.finish && t < 4800,
    rates:
      id === "custom" || (id === "rates" && t >= ratesTiming.edit + 500)
        ? { ...rates, medium: 15 }
        : rates,
  };
}

function readingExample(
  id: GuideExample["id"],
  t: number,
  today: string,
  section: Section,
) {
  const panel = panelAt(t);
  const type = typingAt(t);
  const past = id === "history" ? addDays(today, -1) : today;
  const yesterdayVisible = id === "history" && weekDates(today).includes(past);
  const habits: Habit[] = [];
  let editHabitId: number | undefined;
  let form: ReturnType<typeof panel> = null;
  let balance: number | undefined;
  const reading = "Читать 10 минут";
  const daily = weekdays.map((day) => day.value);
  const days =
    id === "schedule"
      ? daily.filter(
          (day) => (day !== 6 || t < 4400) && (day !== 0 || t < 5800),
        )
      : id === "habitMultiple"
        ? daily.slice(0, 5)
        : daily;
  if (id === "habitNew") form = panel("habit", 1150, 3500);
  if (id === "schedule" || id === "habitMultiple") {
    form =
      id === "schedule" ? panel("habit", 2700, 7400) : panel("habit", 0, 2950);
    if (form) editHabitId = 1;
  }
  if (
    (section === "Habits" || section === "history") &&
    (id !== "habitNew" || t >= 3500)
  ) {
    const count =
      id === "habitMarks"
        ? t < 3100
          ? 0
          : t < 5300
            ? 1
            : t < 6500
              ? 2
              : 1
        : 0;
    const marks: Habit["marks"] = [];
    if (id === "history" || id === "streak") {
      const length =
        id === "history"
          ? 7
          : Math.min(5, 1 + Math.max(0, Math.floor((t - 1300) / 550)));
      for (let i = 0; i < length; i++) {
        const offset = i - length + 1;
        marks.push({
          date: addDays(today, offset),
          completed: id !== "history" || offset !== -1 || t >= 5000,
        });
      }
    } else if (count) marks.push({ date: today, completed: true, count });
    balance = marks.reduce(
      (sum, mark) =>
        sum + (mark.completed ? rates.medium * (mark.count ?? 1) : 0),
      0,
    );
    const habitStart =
      id === "streak" || id === "history" ? addDays(today, -7) : today;
    const schedules = [{ effectiveFrom: habitStart, weekdays: daily }];
    if (
      (id === "schedule" && t >= 7400) ||
      id === "habitMultiple" ||
      id === "habitMarks"
    )
      schedules.push({
        effectiveFrom: addDays(today, 1),
        weekdays: daily.slice(0, 5),
      });
    habits.push({
      id: 1,
      title: reading,
      createdDate: habitStart,
      difficulty: "medium",
      rewardOverride: null,
      repeatable:
        id === "habitMarks" ||
        id === "streak" ||
        id === "history" ||
        (id === "habitMultiple" && !form),
      schedules,
      marks,
    });
  }

  return {
    form,
    habits,
    editHabitId,
    balance,
    habitDraft: {
      title: id === "habitNew" ? type(reading, 1350) : reading,
      days,
      repeatable: id === "habitMultiple" && t >= 1400,
    },
    habitDate:
      id === "history" && (t >= 3200 || !yesterdayVisible) ? past : today,
  };
}

function rewardExample(id: GuideExample["id"], t: number, today: string) {
  const goals: Goal[] = [];
  const panel = panelAt(t);
  const type = typingAt(t);
  let form: ReturnType<typeof panel> = null;
  let balance: number | undefined;
  const achievement = id === "earnReward";
  const comparing = id === "rewardKinds";
  const selectingAchievement = comparing && t >= 1650 && t < 3700;
  const wish: Goal = {
    id: 1,
    title: coinPrize,
    type: "wish",
    price: coffeePrice,
    target: 1,
    progress: 0,
    purchaseCount: 0,
    purchasedAt: null,
    condition: "",
    reward: "",
  };
  const reward: Goal = {
    ...wish,
    id: 2,
    type: "reward",
    price: 0,
    title: goalTitle,
    reward: goalReward,
  };
  if (comparing) {
    form = panel("goal", 0, 4600);
    balance = beforePurchase;
    if (!form) goals.push(wish, reward);
  }
  if (id === "coinReward" || achievement) {
    const { add, save, first, second } = purchaseTiming;
    const purchases =
      achievement || t >= second + 300 ? 2 : t >= first + 300 ? 1 : 0;
    balance = beforePurchase - purchases * coffeePrice;
    if (achievement || t >= save + 300) {
      goals.push({
        ...wish,
        repeatable: true,
        purchaseCount: purchases,
        purchasedAt: purchases ? today + "T12:00:00" : null,
      });
    }
    if (achievement) {
      form = panel("goal", 1000, 5200);
      if (t >= 5200) goals.push({ ...reward, progress: t >= 7200 ? 1 : 0 });
    } else {
      form = panel("goal", add + 300, save + 300);
    }
  }

  return {
    form,
    goals,
    balance,
    goalDraft: achievement
      ? {
          type: t < 2750 ? ("wish" as const) : ("reward" as const),
          title: t < 2750 ? type(goalReward, 1300) : type(goalTitle, 3000),
          reward: type(goalReward, 1300),
          price: "",
        }
      : {
          title: selectingAchievement
            ? type(goalTitle, 1800)
            : comparing
              ? coinPrize
              : type(coinPrize, 1450),
          type: selectingAchievement ? ("reward" as const) : ("wish" as const),
          price: comparing
            ? String(coffeePrice)
            : type(String(coffeePrice), 2700, 160),
          reward: selectingAchievement ? coinPrize : "",
          repeatable: id === "coinReward" && t >= purchaseTiming.multiple + 300,
        },
  };
}
