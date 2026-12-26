import { duration, introduction, type Lesson } from "./lessons";
import type { TouchTarget } from "./TouchHint";

type Cue = readonly [target: TouchTarget, at: number, hold?: number];

export const completionTimes = [1100, 3000, 4900] as const;
export const ratesTiming = {
  menu: 1000,
  settings: 2750,
  scroll: 4200,
  rewards: 6600,
  edit: 8400,
  save: 10500,
} as const;
export const purchaseTiming = {
  add: 900,
  multiple: 4100,
  save: 5800,
  first: 7800,
  second: 9900,
} as const;

export const voiceTiming = {
  hold: 650,
  open: 1100,
  chooseVoice: 3400,
  dictate: 5000,
  stop: 7550,
  save: 9100,
  reopen: 10700,
  chooseText: 12900,
} as const;

export const optionsTiming = {
  date: 1100,
  today: 2800,
  reminder: 4400,
  minutes: 6000,
  confirm: 7450,
  difficulty: 8800,
  high: 10200,
  more: 11600,
  firstItem: 14100,
  secondItem: 15600,
  amount: 17300,
  save: 19500,
} as const;

function example<const Id extends string>(
  id: Id,
  title: string,
  description: string,
  end: number,
  ...cues: Cue[]
) {
  return {
    id,
    title,
    description,
    steps: [...cues.map(([, at]) => at), end],
    cues,
  };
}

export const welcomeTitle = "Для чего нужен Ritmo?";

export const swipeTiming = {
  start: 850,
  revealed: 1600,
  press: 2750,
  finish: 3050,
} as const;

// Отдельные демонстрации для справки, не входящие в основные темы.
export const extraExamples = [
  example(
    "move",
    "Перенесите дело",
    "Смахните задачу влево, нажмите на календарь и выберите новый день. Время напоминания сохранится.",
    5000,
    ["swipe", swipeTiming.start],
    ["move", swipeTiming.press],
  ),
  example(
    "calendar",
    "Задача на конкретный день",
    "Откройте «Календарь» в боковом меню. Выберите день и нажмите «+». Дата уже будет указана в задаче.",
    6200,
    ["calendarDay", 900],
    ["add", 2200],
    ["save", 4700],
  ),
  example(
    "dates",
    "Повтор в выбранные даты",
    "Если задача повторяется без регулярного расписания, нажмите «Повтор» → «Несколько дат». Выберите даты в календаре. На каждую появится отдельная задача.",
    7600,
    ["repeat", 850],
    ["dates", 2000],
    ["date15", 3600],
    ["date22", 4900],
    ["save", 6300],
  ),
  example(
    "restore",
    "Удаление и восстановление",
    "Смахните задачу влево и нажмите корзину. Удалили случайно? Нажмите «Восстановить», пока сообщение видно на экране.",
    6100,
    ["swipe", swipeTiming.start],
    ["trash", swipeTiming.press],
    ["undo", 4500],
  ),
] as const;

export const guides = {
  intro: {
    title: "Знакомство с Ritmo",
    question: welcomeTitle,
    description:
      "Ritmo помогает планировать день, меньше откладывать дела и сохранять мотивацию с помощью наград.\n\n" +
      "Игровая форма позволяет преодолеть психологический барьер — «разрыв» между пониманием «Надо» и переходом к реализации — фактическим действиям.",
    overview: [
      ["tasks", "Планируйте свои дела."],
      ["coins", "Получайте монеты за выполненные задачи."],
      ["gift", "Тратьте монеты на награды, которые придумали сами."],
    ],
    practice:
      "Подумайте, что вам хочется сделать и чем порадовать себя за результат. Начните с того, что для вас важно.",
    lessons: introduction,
  },
  planning: {
    title: "Планирование дел",
    question: "Как планировать дела в Ritmo?",
    description:
      "В Ritmo вы можете планировать дела так, как вам удобно. Настраивайте задачи под свои потребности, распределяйте их по дням и легко управляйте своими планами.",
    overview: null,
    practice:
      "Кому-то удобнее видеть весь список дел, а кому-то — план на день. Выберите способ, который подходит вам.",
    lessons: [
      example(
        "todayTask",
        "Создание задачи",
        "Нажмите «+», введите название и заполните нужные поля. Чтобы сохранить задачу, нажмите «Добавить задачу».",
        4800,
        ["add", 800],
        ["save", 3300],
      ),
      example(
        "voice",
        "Текстовый и голосовой ввод",
        "Добавляйте задачи с клавиатуры или голосом. Чтобы переключить режим ввода, зажмите кнопку добавления и выберите нужный вариант.",
        14500,
        ["add", voiceTiming.open, voiceTiming.hold],
        ["voice", voiceTiming.chooseVoice],
        ["add", voiceTiming.dictate],
        ["stopDictation", voiceTiming.stop],
        ["save", voiceTiming.save],
        ["add", voiceTiming.reopen, voiceTiming.hold],
        ["standard", voiceTiming.chooseText],
      ),
      example(
        "taskOptions",
        "Настройка задачи",
        "Выберите дату, время напоминания и сложность. В «Дополнительно» добавьте описание, чек-лист или индивидуальную награду. Нажмите на счётчик чек-листа в списке задач, чтобы отметить пункты.",
        21000,
        ["date", optionsTiming.date],
        ["todayShortcut", optionsTiming.today],
        ["reminder", optionsTiming.reminder],
        ["halfHour", optionsTiming.minutes],
        ["confirmTime", optionsTiming.confirm],
        ["difficulty", optionsTiming.difficulty],
        ["high", optionsTiming.high],
        ["more", optionsTiming.more],
        ["newItem", optionsTiming.firstItem],
        ["newItem", optionsTiming.secondItem],
        ["amount", optionsTiming.amount],
        ["save", optionsTiming.save],
      ),
      example(
        "weekly",
        "Повторяющиеся задачи",
        "Нажмите «Повтор», чтобы не создавать одну и ту же задачу заново. Выберите ежедневный повтор, дни недели или несколько отдельных дат.",
        7300,
        ["repeat", 800],
        ["weekly", 1950],
        ["day1", 3100],
        ["day5", 4250],
        ["save", 6000],
      ),
      example(
        "capture",
        "Все задачи",
        "Здесь собраны все дела, а фильтры помогают найти нужные. По умолчанию новые задачи в этом разделе создаются без даты.",
        7600,
        ["upcomingTasks", 950],
        ["allTasks", 2500],
        ["add", 3900],
        ["save", 6100],
      ),
      example(
        "monthView",
        "Календарь",
        "Задачи с датой автоматически появляются в календаре. Нажмите на день, чтобы посмотреть план или добавить новое дело.",
        5100,
        ["calendarToday", 1900],
      ),
      example(
        "sort",
        "Быстрое управление задачами",
        "В разделе «Сегодня» зажмите задачу и перетащите её на нужное место. Смахните задачу влево, чтобы перенести её на другой день или удалить.",
        6600,
        ["drag", 1350],
        ["swipe", 4000],
      ),
    ],
  },
  coins: {
    title: "Монеты и награды",
    question: "Зачем поощрять себя за дела?",
    description:
      "За трудное дело проще взяться, когда вы знаете, какая награда вас ждёт. В Ritmo вы сами решаете, чем себя порадовать и за что.",
    overview: null,
    practice:
      "Подумайте, чем вам хотелось бы себя порадовать. Добавьте награду и выберите, как её получить.",
    lessons: [
      example(
        "difficulty",
        "Монеты за выполнение",
        "Отмечайте выполненные задачи и привычки, чтобы получать монеты. По умолчанию за сложные дела вы получаете больше.",
        6900,
        ["task:1", completionTimes[0]],
        ["task:2", completionTimes[1]],
        ["task:3", completionTimes[2]],
      ),
      example(
        "rates",
        "Сколько монет получать",
        "В боковом меню откройте «Настройки». В разделе «Монеты» нажмите «Награды за выполнение» и выберите, сколько монет получать за каждый уровень сложности.",
        12300,
        ["menu", ratesTiming.menu],
        ["settings", ratesTiming.settings],
        ["coinSettings", ratesTiming.rewards],
        ["rate", ratesTiming.edit],
        ["save", ratesTiming.save],
      ),
      example(
        "custom",
        "Индивидуальная награда",
        "Для отдельной задачи можно задать своё количество монет. Откройте «Дополнительно» и заполните поле «Индивидуальная награда».",
        7100,
        ["more", 900],
        ["amount", 2450],
        ["save", 4300],
        ["task:1", 5400],
      ),
      example(
        "rewardKinds",
        "Два вида наград",
        "На награду «За монеты» можно накопить, выполняя разные дела. Награду «За достижение» вы получаете за конкретный результат без траты монет.",
        6900,
        ["achievement", 1350],
        ["wish", 3400],
      ),
      example(
        "coinReward",
        "Награда за монеты",
        "В «Наградах» нажмите «+» и назначьте цену в монетах. Когда накопите, нажмите «Купить». Многоразовую награду можно купить снова.",
        11800,
        ["add", purchaseTiming.add],
        ["multiple", purchaseTiming.multiple],
        ["save", purchaseTiming.save],
        ["buy", purchaseTiming.first],
        ["buy", purchaseTiming.second],
      ),
      example(
        "earnReward",
        "Награда за достижение",
        "Выберите «За достижение» и укажите условие. Например, пообещайте себе десерт за прочитанную книгу. Дочитали? Нажмите «Выполнить».",
        8800,
        ["add", 700],
        ["achievement", 2450],
        ["save", 4850],
        ["claim", 6850],
      ),
    ],
  },
  habits: {
    title: "Привычки",
    question: "Как сделать новое дело привычкой?",
    description:
      "Вернуть книгу к пятнице — задача. Читать по 10 минут в день — привычка. Выберите удобные дни и отмечайте каждое выполнение, чтобы видеть свой прогресс.",
    overview: null,
    practice:
      "Подумайте, что вам хотелось бы делать регулярно. Выберите ритм, которого вам будет легко придерживаться.",
    lessons: [
      example(
        "habitNew",
        "Создание привычки",
        "В «Привычках» нажмите «+» и назовите действие. Например, «Читать 10 минут». Так сразу понятно, когда поставить отметку.",
        5000,
        ["add", 850],
        ["save", 3200],
      ),
      example(
        "schedule",
        "Расписание",
        "Откройте привычку или смахните её влево в списке. Нажмите на карандаш и выберите дни занятий. Дни отдыха не прервут серию.",
        8900,
        ["openHabit", 900],
        ["editHabit", 2400],
        ["day6", 4100],
        ["day0", 5500],
        ["save", 7100],
      ),
      example(
        "habitMultiple",
        "Несколько раз в день",
        "Читаете утром и вечером? Включите «Многоразовая привычка», чтобы отмечать чтение дважды в день.",
        4500,
        ["multiple", 1100],
        ["save", 2650],
      ),
      example(
        "habitMarks",
        "Отметки и монеты",
        "Прочитали ещё 10 минут? Нажмите «+», чтобы получить монеты. Если добавили лишнюю отметку, снимите её кнопкой «−».",
        7900,
        ["plus", 2800],
        ["plus", 5000],
        ["minus", 6200],
      ),
      example(
        "streak",
        "Серия без пропусков",
        "Серия показывает, сколько дней подряд вы следовали расписанию. Несколько отметок за день продлевают серию на один день. Чтобы сделать перерыв и сохранить серию, нажмите на паузу рядом с карандашом.",
        6000,
        ["openHabit", 1000],
        ["streak", 4000],
      ),
      example(
        "history",
        "История отметок",
        "Нажмите на название привычки, чтобы увидеть историю. Забыли отметить чтение вчера? Выберите этот день и нажмите «+».",
        7000,
        ["openHabit", 900],
        ["past", 2900],
        ["plus", 4700],
      ),
    ],
  },
  projects: {
    title: "Проекты",
    question: "Когда пригодится проект?",
    description:
      "Проект объединяет задачи с общей целью. Например, все дела к отпуску можно собрать в одном месте, чтобы сразу видеть, что осталось сделать.",
    overview: null,
    practice:
      "Какие дела ведут вас к одной цели? Объедините их в проект, чтобы видеть, что уже сделано и что ещё впереди.",
    lessons: [
      example(
        "projectNew",
        "Создание проекта",
        "В боковом меню откройте «Проекты» и нажмите «+». Введите название, например «Отпуск», и выберите цвет проекта.",
        5800,
        ["add", 800],
        ["color", 3000],
        ["save", 4350],
      ),
      example(
        "projectPlan",
        "Новая задача в проекте",
        "Откройте проект и нажмите «+». Запишите первый шаг, например «Забронировать жильё». Проект уже выбран в задаче.",
        6600,
        ["openProject", 900],
        ["add", 2300],
        ["save", 4900],
      ),
      example(
        "projectTask",
        "Задача из общего списка",
        "Уже записали дело? Откройте его в разделе «Все задачи», нажмите «Проект» и выберите «Отпуск». Сохраните изменения.",
        6600,
        ["editTask:1", 800],
        ["project", 2000],
        ["chooseProject", 3300],
        ["save", 4650],
      ),
      example(
        "projectDates",
        "План по дням",
        "Назначьте каждой задаче свою дату. Например, купите билеты сегодня, а жильё забронируйте завтра.",
        7000,
        ["editTask:2", 900],
        ["date", 2200],
        ["tomorrowShortcut", 3650],
        ["save", 5000],
      ),
      example(
        "projectFilter",
        "Фильтр по проекту",
        "В разделе «Все задачи» нажмите «Все проекты» и выберите нужный. Чтобы снова увидеть весь список, верните «Все проекты».",
        7000,
        ["filter", 850],
        ["chooseProject", 2000],
        ["filter", 4000],
        ["allProjects", 5200],
      ),
    ],
  },
  matrix: {
    title: "Матрица Эйзенхауэра",
    question: "За какое дело взяться первым?",
    description:
      "Важные дела приближают вас к цели, а срочные требуют внимания прямо сейчас. Матрица помогает решить, с чего начать и что может подождать.",
    overview: null,
    practice:
      "Подумайте, какие дела для вас важны, а какие не могут ждать. Матрица поможет решить, с чего начать.",
    lessons: [
      example(
        "quadrants",
        "Четыре группы задач",
        "Откройте матрицу в боковом меню. Вверху — важные дела, слева — срочные. Задачи без выбранной группы попадают в группу IV.",
        8400,
        ["do", 1100],
        ["plan", 3000],
        ["delegate", 4900],
        ["review", 6800],
      ),
      example(
        "urgent",
        "I. Срочно и важно",
        "Начните с дел, которые нельзя отложить без последствий. Например, оплатите счёт сегодня, чтобы избежать штрафа.",
        4800,
        ["do", 1400],
      ),
      example(
        "assign",
        "II. Не срочно, но важно",
        "До сдачи отчёта ещё неделя. Запланируйте работу заранее. Откройте задачу, нажмите «Матрица» и выберите группу II.",
        7800,
        ["editTask:1", 900],
        ["matrix", 2400],
        ["selectPlan", 4100],
        ["save", 5700],
      ),
      example(
        "delegateTask",
        "III. Срочно, но не важно",
        "Курьер уже в пути, а вы пишете отчёт. Если посылку может принять кто-то из близких, попросите о помощи.",
        4800,
        ["delegate", 1400],
      ),
      example(
        "reviewTask",
        "IV. Не срочно и не важно",
        "Подумайте, стоит ли оставлять дело в плане. Например, просмотр ленты можно отложить или совсем убрать из списка.",
        4800,
        ["review", 1400],
      ),
      example(
        "matrixDrag",
        "Смена приоритета",
        "Отчёт попросили сдать сегодня? Зажмите задачу и перетащите её из группы II в группу I. Дата задачи при этом не изменится.",
        5000,
        ["drag", 1450],
      ),
    ],
  },
} as const;

export type GuideId = keyof typeof guides;
export type GuideExample =
  | (typeof guides)[Exclude<GuideId, "intro">]["lessons"][number]
  | (typeof extraExamples)[number];
export type PlayerLesson = Lesson | GuideExample;
export const guideIds = Object.keys(guides) as GuideId[];

export function startPage(guide: GuideId, lessonId?: PlayerLesson["id"]) {
  const index = guides[guide].lessons.findIndex(
    (lesson) => lesson.id === lessonId,
  );
  return index + 1;
}

export function summary(lessons: readonly PlayerLesson[]) {
  const totalMs = lessons.reduce((sum, item) => sum + duration(item), 0);
  const seconds = Math.round(totalMs / 5000) * 5;
  return `${lessons.length} ${lessons.length < 5 ? "примера" : "примеров"} · около ${seconds} сек.`;
}
