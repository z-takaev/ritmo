import { memo, type PropsWithChildren } from "react";
import { TasksScope } from "../tasks/TasksProvider";
import { GoalsScope } from "../goals/GoalsProvider";
import { HabitsScope } from "../habits/HabitsProvider";
import { CoinsScope } from "../coins/CoinsProvider";
import { TasksScreen } from "../screens/TasksScreen";
import { HabitsScreen } from "../screens/HabitsScreen";
import { GoalsScreen } from "../screens/GoalsScreen";
import { ProfileContent } from "../screens/ProfileScreen";
import { MainHeader } from "../navigation/MainHeader";
import { TabBarContent } from "../navigation/MainTabBar";
import { defaultBottomTabs } from "../navigation/items";
import { exampleData, type ExampleState } from "./exampleData";

const noop = async () => {};
const inert = {
  loading: false,
  busy: false,
  error: null,
  create: noop,
  update: noop,
  remove: noop,
  reorder: noop,
  reload: noop,
  setCompleted: noop,
};
const routes = defaultBottomTabs.map((name) => ({ name, key: name }));

export const StoryScene = memo(function StoryScene({
  section,
  today,
  balance,
  period,
  ...state
}: ExampleState & {
  section: "Tasks" | "Habits" | "Goals" | "Profile";
  today: string;
  balance: number;
  period: "week" | "month";
}) {
  const { tasks, habits, goals, history } = exampleData(today, state);
  return (
    <ExampleScope data={{ tasks, habits, goals, history }} balance={balance}>
      <MainHeader section={section} />
      {section === "Tasks" ? (
        <TasksScreen />
      ) : section === "Habits" ? (
        <HabitsScreen />
      ) : section === "Goals" ? (
        <GoalsScreen />
      ) : (
        <ProfileContent
          previewPeriod={period}
          today={today}
          loading={false}
          error={null}
          reload={noop}
          snapshot={{
            tasks,
            habits: habits.map((habit) => ({ ...habit, deletedAt: null })),
            operations: history,
            experience: history.length * 10,
          }}
        />
      )}
      <TabBarContent
        routes={routes}
        index={defaultBottomTabs.indexOf(section)}
      />
    </ExampleScope>
  );
});

const empty = { tasks: [], habits: [], goals: [], history: [] };
export function ExampleScope({
  children,
  data = empty,
  balance = 0,
}: PropsWithChildren<{
  data?: ReturnType<typeof exampleData>;
  balance?: number;
}>) {
  const { tasks, habits, goals, history } = data;
  return (
    <TasksScope
      value={{ ...inert, tasks, loadMonth: noop, moveToMatrix: noop }}
    >
      <HabitsScope value={{ ...inert, habits, setCount: noop }}>
        <GoalsScope
          value={{
            ...inert,
            goals,
            purchase: noop,
            cancelPurchase: noop,
            setProgress: noop,
          }}
        >
          <CoinsScope
            value={{
              ...inert,
              balance,
              history,
              rates: { low: 5, medium: 10, high: 20 },
              setBalance: noop,
              saveRates: noop,
            }}
          >
            {children}
          </CoinsScope>
        </GoalsScope>
      </HabitsScope>
    </TasksScope>
  );
}
