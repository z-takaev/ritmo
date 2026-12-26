import { memo, useMemo } from "react";
import { StyleSheet, View, Text } from "react-native";
import { TimePicker } from "../components/TimePicker";
import { PanelScreen } from "../components/PanelBackdrop";
import { FeedbackNotice } from "../components/FeedbackProvider";
import { Content, ui } from "../components/ui";
import { AppIcon } from "../components/AppIcon";
import { useTheme } from "../theme/ThemeProvider";
import { SideMenuPreview } from "../navigation/SideMenu";
import { SettingsScreen } from "../screens/SettingsScreen";
import { MainHeader } from "../navigation/MainHeader";
import { TabBarContent } from "../navigation/MainTabBar";
import { navigationItems } from "../navigation/items";
import { ProjectsScope } from "../projects/ProjectsProvider";
import { useSettings, SettingsScope } from "../settings/SettingsProvider";
import { TaskForm } from "../screens/TaskFormScreen";
import { GoalForm } from "../screens/GoalFormScreen";
import { HabitForm } from "../screens/HabitFormScreen";
import { ProjectForm } from "../screens/ProjectFormScreen";
import { AddModePanel } from "../screens/AddModeScreen";
import { CalendarContent } from "../screens/CalendarScreen";
import { AllTasksContent } from "../screens/AllTasksScreen";
import { TasksScreen } from "../screens/TasksScreen";
import { GoalsScreen } from "../screens/GoalsScreen";
import { HabitsScreen } from "../screens/HabitsScreen";
import { HabitDetails } from "../screens/HabitDetailScreen";
import { RatesForm } from "../screens/CoinSettingsScreen";
import { MatrixScreen } from "../screens/MatrixScreen";
import { ProjectDetails } from "../screens/ProjectDetailScreen";
import { ProjectsScreen } from "../screens/ProjectsScreen";
import { ExampleScope } from "./StoryScene";
import {
  guideFrame,
  matrixHighlight,
  vacation,
  swipeFrame,
} from "./guideFrame";
import type { GuideExample } from "./guides";
import { GesturePreview } from "./TouchHint";
import { sourceKey, type CoinOperation } from "../coins/ledger";

type Frame = ReturnType<typeof guideFrame>;
const noop = async () => {};
const navigation = { goBack: noop, navigate: noop };
const props = { navigation, route: {} };
const projects = {
  projects: [vacation],
  loading: false,
  busy: false,
  error: null,
  create: async () => 0,
  update: noop,
  remove: noop,
  reorder: noop,
  reload: noop,
};
const routes = navigationItems.map(({ name }) => ({ name, key: name }));
const notice = {
  key: "example",
  id: 1,
  message: "Задача удалена",
  actionLabel: "Восстановить",
  action: noop,
};

function Panel({ frame }: { frame: Frame }) {
  switch (frame.form?.name) {
    case "menu":
      return <SideMenuPreview />;
    case "task":
      return (
        <TaskForm
          navigation={navigation}
          route={{ params: { taskId: frame.editTaskId } }}
          preview={frame.taskDraft}
        />
      );
    case "project":
      return <ProjectForm {...props} preview={frame.projectDraft} />;
    case "habit":
      return (
        <HabitForm
          navigation={navigation}
          route={{ params: { habitId: frame.editHabitId } }}
          preview={frame.habitDraft}
        />
      );
    case "mode":
      return <AddModePanel navigation={navigation} />;
    case "goal":
      return <GoalForm {...props} preview={frame.goalDraft} />;
    default:
      return null;
  }
}

function Body({ frame }: { frame: Frame }) {
  switch (frame.section) {
    case "Calendar":
      return (
        <CalendarContent
          previewDate={frame.calendarDate}
          previewList={frame.showCalendarList}
        />
      );
    case "AllTasks":
      return <AllTasksContent preview={frame.filter} />;
    case "Habits":
      return <HabitsScreen />;
    case "Goals":
      return <GoalsScreen />;
    case "projectDetail":
      return <ProjectDetails navigation={navigation} projectId={vacation.id} />;
    case "Projects":
      return <ProjectsScreen />;
    case "Matrix":
      return <MatrixScreen />;
    case "Settings":
      return (
        <SettingsScreen
          navigation={navigation}
          previewCoins={frame.previewCoins}
        />
      );
    case "CoinSettings":
      return (
        <Content>
          <RatesForm key={frame.rates.medium} initial={frame.rates} />
        </Content>
      );
    case "history":
      return (
        <HabitDetails
          navigation={navigation}
          route={{ params: { habitId: 1 } }}
          previewDate={frame.habitDate}
        />
      );
    case "Tasks":
      return <TasksScreen />;
  }
}

const Scene = memo(function Scene({
  id,
  time,
  today,
}: {
  id: GuideExample["id"];
  time: number;
  today: string;
}) {
  const frame = guideFrame(id, time, today);
  const { section, tasks, habits, goals, form, balance } = frame;
  const { colors } = useTheme();
  const settings = useSettings();
  const history: CoinOperation[] = [];
  for (const task of tasks) {
    if (!task.completedAt) continue;
    const key = sourceKey({ type: "task", id: task.id, label: task.title });
    history.push({
      id: history.length + 1,
      sourceType: "task",
      sourceId: task.id,
      sourceKey: key,
      sourceDate: null,
      amount: task.rewardOverride ?? frame.rates[task.difficulty],
      operationKey: key,
      label: task.title,
      cycle: 1,
      kind: "earn",
      reversesId: null,
      createdAt: task.completedAt,
    });
  }
  for (const habit of habits)
    for (const mark of habit.marks) {
      if (!mark.completed) continue;
      const key = sourceKey({
        type: "habit",
        id: habit.id,
        date: mark.date,
        label: habit.title,
      });
      history.push({
        id: history.length + 1,
        sourceType: "habit",
        sourceId: habit.id,
        sourceKey: key,
        sourceDate: mark.date,
        amount: frame.rates[habit.difficulty] * (mark.count ?? 1),
        operationKey: key,
        label: habit.title,
        cycle: 1,
        kind: "earn",
        reversesId: null,
        createdAt: mark.date + "T12:00:00",
      });
    }
  const detailTitle =
    section === "history"
      ? "Привычка"
      : section === "CoinSettings"
        ? "Тарифы монет"
        : section === "projectDetail"
          ? "Проект"
          : null;
  const content = (
    <ExampleScope
      data={{ tasks, habits, goals, history }}
      balance={balance}
      coinRates={frame.rates}
    >
      <PanelScreen screenKey="lesson">
        {detailTitle ? (
          <View style={[ui.row, { paddingHorizontal: 16, minHeight: 56 }]}>
            <AppIcon name="previous" color={colors.text} />
            <Text style={[ui.sectionTitle, { color: colors.text }]}>
              {detailTitle}
            </Text>
          </View>
        ) : (
          <MainHeader section={section} />
        )}
        <Body frame={frame} />
        {!detailTitle && (
          <TabBarContent
            routes={routes}
            index={routes.findIndex((route) => route.name === section)}
          />
        )}
        {frame.showUndo && <FeedbackNotice notice={notice} onClose={noop} />}
      </PanelScreen>
      {form && (
        <View key={form.name} style={StyleSheet.absoluteFill}>
          <PanelScreen screenKey="panel" previousScreenKey="lesson">
            <Panel frame={frame} />
          </PanelScreen>
        </View>
      )}
      {frame.previewTime && (
        <View style={StyleSheet.absoluteFill}>
          <PanelScreen screenKey="time" previousScreenKey="panel">
            <TimePicker
              value={null}
              previewTime={frame.previewTime}
              onSelect={noop}
              onClose={noop}
            />
          </PanelScreen>
        </View>
      )}
    </ExampleScope>
  );
  if (frame.voice)
    return (
      <SettingsScope value={{ ...settings, addMode: "voice" }}>
        {content}
      </SettingsScope>
    );
  if (frame.showProjects)
    return <ProjectsScope value={projects}>{content}</ProjectsScope>;
  return content;
});

export function GuideScene({
  lesson,
  time,
  today,
  reduced,
}: {
  lesson: GuideExample;
  time: number;
  today: string;
  reduced: boolean;
}) {
  const { id } = lesson;
  const sceneTime = Math.floor(time / 100) * 100;
  const motion = useMemo(() => {
    const progress = (start: number, end: number) =>
      Math.min(1, Math.max(0, (time - start) / (end - start)));
    if (id === "move" || id === "restore") return swipeFrame(time);
    if (id === "sort" && time >= 3700) {
      return { swipe: progress(4000, 4800), touch: time < 4800 };
    }
    const highlight = matrixHighlight(id, time);
    if (highlight) return { touch: false, highlight };
    if ((id === "sort" || id === "matrixDrag") && time >= 950 && time < 3000)
      return {
        drag: progress(1550, 2850),
        touch: true,
        matrix: id === "matrixDrag",
      };
    return null;
  }, [id, time]);
  return (
    <GesturePreview.Provider value={motion}>
      <Scene id={id} today={today} time={reduced ? time : sceneTime} />
    </GesturePreview.Provider>
  );
}
