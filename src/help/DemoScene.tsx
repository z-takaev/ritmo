import { memo, useState, type PropsWithChildren } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import {
  PanelScreen,
  PanelBackdropProvider,
} from "../components/PanelBackdrop";
import { StaticListContext } from "../components/ReorderableCollection";
import { TaskDateProvider } from "../navigation/TaskDateProvider";
import { defaultBottomTabs, defaultSideMenu } from "../navigation/items";
import { TaskForm } from "../screens/TaskFormScreen";
import { exampleData } from "./exampleData";
import { GoalForm } from "../screens/GoalFormScreen";
import { ProjectsScope } from "../projects/ProjectsProvider";
import { SettingsScope } from "../settings/SettingsProvider";
import { RemindersScope } from "../reminders/RemindersProvider";
import { useTheme } from "../theme/ThemeProvider";
import { useToday } from "../tasks/useToday";
import { StoryScene, ExampleScope } from "./StoryScene";
import { TouchContext, type TouchTarget } from "./TouchHint";
import { GuideScene } from "./GuideScene";
import type { PlayerLesson } from "./guides";
import { introduction, sceneFrame, type Lesson } from "./lessons";

const noop = async () => {};
const navigation = { goBack: noop };
const emptyRoute = {};
const insets = { top: 0, bottom: 0, left: 0, right: 0 };
const settings = {
  theme: "system",
  addMode: "standard",
  completionSound: "classic",
  rewardSound: "purchase",
  bottomTabs: defaultBottomTabs,
  sideMenu: defaultSideMenu,
  saveAddMode: noop,
  saveTheme: noop,
  saveBottomTabs: noop,
  saveSideMenu: noop,
  saveCompletionSound: noop,
  saveRewardSound: noop,
} as const;
const projects = {
  projects: [],
  loading: false,
  busy: false,
  error: null,
  create: async () => 0,
  update: noop,
  remove: noop,
  reorder: noop,
  reload: noop,
};
const reminders = {
  error: null,
  permissionGranted: true,
  retry: noop,
  requestPermission: noop,
  managePermission: noop,
};
const introSettings = {
  ...settings,
  bottomTabs: defaultBottomTabs.filter((tab) => tab !== "Habits"),
};
const targets: Record<Lesson["id"], (TouchTarget | null)[]> = {
  create: ["add", "save"],
  challenge: ["editTask:3", "difficulty", "high", "save"],
  reward: ["add", "save"],
  complete: ["task:1", "task:2", "task:3"],
  buy: ["buy"],
  profile: [null, "month", "week"],
};

const Form = memo(function Form({
  id,
  today,
  title,
  price,
  difficulty,
  picker,
}: Pick<
  ReturnType<typeof sceneFrame>,
  "title" | "price" | "difficulty" | "picker"
> & {
  id: Lesson["id"];
  today: string;
}) {
  if (id === "reward")
    return (
      <ExampleScope>
        <GoalForm
          navigation={navigation}
          route={emptyRoute}
          preview={{ title, price, reward: "", type: "wish" }}
        />
      </ExampleScope>
    );
  const editing = id === "challenge";
  const data = editing
    ? exampleData(today, sceneFrame(introduction[1], 0))
    : undefined;
  return (
    <ExampleScope data={data}>
      <TaskForm
        navigation={navigation}
        route={{ params: editing ? { taskId: 3 } : { initialDate: today } }}
        preview={{ title, difficulty, picker }}
      />
    </ExampleScope>
  );
});

function DemoEnvironment({
  children,
  intro,
}: PropsWithChildren<{ intro: boolean }>) {
  return (
    <SafeAreaInsetsContext.Provider value={insets}>
      <SettingsScope value={intro ? introSettings : settings}>
        <ProjectsScope value={projects}>
          <RemindersScope value={reminders}>
            <TaskDateProvider>
              <StaticListContext.Provider value>
                <PanelBackdropProvider>{children}</PanelBackdropProvider>
              </StaticListContext.Provider>
            </TaskDateProvider>
          </RemindersScope>
        </ProjectsScope>
      </SettingsScope>
    </SafeAreaInsetsContext.Provider>
  );
}

export function DemoScene({
  lesson,
  time,
  reduced,
}: {
  lesson: PlayerLesson;
  time: number;
  reduced: boolean;
}) {
  const { colors } = useTheme();
  const today = useToday();
  const { height, fontScale, width } = useWindowDimensions();
  const [available, setAvailable] = useState(0);
  const frameWidth = Math.min(440, Math.max(350, width));
  const frameHeight = Math.max(
    650,
    Math.min(850, height - 48),
    Math.min(1200, fontScale * 620),
  );
  const scale = Math.min(
    available / frameWidth,
    Math.max(360, height * 0.56) / frameHeight,
    1,
  );
  const initial = "cues" in lesson ? null : sceneFrame(lesson, time);
  const cues: readonly (readonly [TouchTarget | null, number, number?])[] =
    "cues" in lesson
      ? lesson.cues
      : targets[lesson.id].map(
          (target, i) => [target, lesson.steps[i]] as const,
        );
  const touch = cues.find(
    ([, at, hold = 0]) => time >= at - 650 && time <= at + hold + 290,
  );
  const offsetFromTap = touch ? time - touch[1] : 0;
  const touchOffset =
    offsetFromTap < 0
      ? offsetFromTap
      : Math.max(0, offsetFromTap - (touch?.[2] ?? 0));
  const offset = reduced ? 0 : (initial?.slide ?? 0);
  return (
    <View
      style={[
        styles.viewport,
        {
          height: Math.max(1, scale * frameHeight),
          backgroundColor: colors.surface,
        },
      ]}
      onLayout={(e) => setAvailable(e.nativeEvent.layout.width)}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {available > 0 && (
        <View
          style={{
            position: "absolute",
            backgroundColor: colors.background,
            borderRadius: 18,
            overflow: "hidden",
            width: frameWidth,
            height: frameHeight,
            transform: [{ scale }],
          }}
        >
          <DemoEnvironment intro={!!initial}>
            <TouchContext.Provider
              value={
                touch?.[0] ? { target: touch[0], offset: touchOffset } : null
              }
            >
              {"cues" in lesson ? (
                <GuideScene
                  lesson={lesson}
                  today={today}
                  time={time}
                  reduced={reduced}
                />
              ) : (
                initial && (
                  <IntroScene
                    id={lesson.id}
                    today={today}
                    offset={offset}
                    frame={initial}
                  />
                )
              )}
            </TouchContext.Provider>
          </DemoEnvironment>
        </View>
      )}
    </View>
  );
}

function IntroScene({
  id,
  today,
  offset,
  frame,
}: {
  id: Lesson["id"];
  today: string;
  offset: number;
  frame: ReturnType<typeof sceneFrame>;
}) {
  const { showForm, slide, title, price, difficulty, picker, ...scene } = frame;
  return (
    <>
      <PanelScreen screenKey="example">
        <StoryScene today={today} {...scene} />
      </PanelScreen>
      {showForm && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [{ translateY: `${offset * 100}%` }],
            },
          ]}
        >
          <PanelScreen screenKey="form" previousScreenKey="example">
            <Form
              id={id}
              today={today}
              title={title}
              price={price}
              difficulty={difficulty}
              picker={picker}
            />
          </PanelScreen>
        </View>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  viewport: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 16,
  },
});
