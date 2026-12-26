import { memo, type PropsWithChildren } from "react";
import { TasksScope } from "../tasks/TasksProvider";
import { GoalsScope } from "../goals/GoalsProvider";
import { HabitsScope } from "../habits/HabitsProvider";
import { CoinsScope } from "../coins/CoinsProvider";
import { TasksScreen } from "../screens/TasksScreen";
import { experience } from "../statistics/experience";
import { GoalsScreen } from "../screens/GoalsScreen";
import { ProfileContent } from "../screens/ProfileScreen";
import { MainHeader } from "../navigation/MainHeader";
import { TabBarContent } from "../navigation/MainTabBar";
import { defaultBottomTabs } from "../navigation/items";
import { exampleData, rates, type ExampleState } from "./exampleData";

const noop = async () => {};
const inert = {
  loading: false,
  busy: false,
  error: null,
  create: noop,
  checkItem: noop,
  pause: noop,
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
  section: "Tasks" | "Goals" | "Profile";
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
            experience: exampleExperience(tasks),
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

function exampleExperience(tasks: ReturnType<typeof exampleData>["tasks"]) {
  return tasks.reduce(
    (sum, task) => sum + (task.completedAt ? experience[task.difficulty] : 0),
    0,
  );
}

const empty = { tasks: [], habits: [], goals: [], history: [] };
export function ExampleScope({
  children,
  data = empty,
  balance = 0,
  coinRates = rates,
}: PropsWithChildren<{
  data?: ReturnType<typeof exampleData>;
  balance?: number;
  coinRates?: typeof rates;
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
              totalExperience: exampleExperience(tasks),
              history,
              rates: coinRates,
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
