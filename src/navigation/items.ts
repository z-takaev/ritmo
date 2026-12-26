export const navigationItems = [
  { name: "Tasks", title: "Сегодня", icon: "today" },
  { name: "Calendar", title: "Календарь", icon: "calendar" },
  {
    name: "Matrix",
    title: "Матрица Эйзенхауэра",
    tabTitle: "Матрица",
    icon: "matrix",
  },
  { name: "Projects", title: "Проекты", icon: "projects" },
  { name: "Habits", title: "Привычки", icon: "habits" },
  { name: "Goals", title: "Награды", icon: "gift" },
  { name: "Profile", title: "Профиль", icon: "profile" },
  { name: "AllTasks", title: "Все задачи", icon: "tasks" },
  { name: "Settings", title: "Настройки", icon: "settings" },
] as const;

export const sideMenuItems = [
  navigationItems.find((item) => item.name === "AllTasks")!,
  ...navigationItems.filter((item) => item.name !== "AllTasks"),
];

export type MainRouteName = (typeof navigationItems)[number]["name"];
export type RootTabs = Record<MainRouteName, undefined>;
export const defaultBottomTabs: MainRouteName[] = [
  "Tasks",
  "Habits",
  "Goals",
  "Profile",
];
export const maxBottomTabs = 4;
export const bottomTabsMetadataKey = "bottom_tabs";

export function validateBottomTabs(
  value: unknown,
): asserts value is MainRouteName[] {
  if (
    !Array.isArray(value) ||
    value.length > maxBottomTabs ||
    new Set(value).size !== value.length ||
    value.some((name) => !navigationItems.some((item) => item.name === name))
  ) {
    throw new Error("Выберите не более 4 пунктов нижней панели.");
  }
}

export const configurableSideMenuItems = sideMenuItems.filter(
  (item) => item.name !== "Settings",
);
export type SideMenuRouteName =
  (typeof configurableSideMenuItems)[number]["name"];
export const defaultSideMenu: SideMenuRouteName[] =
  configurableSideMenuItems.map((item) => item.name);
export const sideMenuMetadataKey = "side_menu";
export const calendarMenuMetadataKey = "calendar_menu_added";
export function validateSideMenu(
  value: unknown,
): asserts value is SideMenuRouteName[] {
  if (
    !Array.isArray(value) ||
    new Set(value).size !== value.length ||
    value.some(
      (name) => !configurableSideMenuItems.some((item) => item.name === name),
    )
  ) {
    throw new Error("Некорректные пункты бокового меню.");
  }
}
