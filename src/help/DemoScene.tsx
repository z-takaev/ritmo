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
import { HabitForm } from "../screens/HabitFormScreen";
import { GoalForm } from "../screens/GoalFormScreen";
import { ProjectsScope } from "../projects/ProjectsProvider";
import { SettingsScope } from "../settings/SettingsProvider";
import { RemindersScope } from "../reminders/RemindersProvider";
import { useTheme } from "../theme/ThemeProvider";
import { useToday } from "../tasks/useToday";
import { StoryScene, ExampleScope } from "./StoryScene";
import { TouchContext, type TouchTarget } from "./TouchHint";
import { sceneFrame, type Lesson } from "./lessons";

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
};
const touches: Record<Lesson["id"], [TouchTarget, number][]> = {
  create: [
    ["add", 900],
    ["save", 4100],
  ],
  complete: [["task", 1600]],
  habit: [
    ["add", 800],
    ["save", 3650],
    ["habit", 4550],
  ],
  reward: [
    ["add", 650],
    ["save", 3300],
    ["add", 4550],
    ["wish", 5700],
    ["save", 8050],
  ],
  buy: [["buy", 1700]],
  profile: [
    ["month", 2800],
    ["week", 5100],
  ],
};

const Form = memo(function Form({
  id,
  title,
  price,
  reward,
  wish,
}: {
  id: Lesson["id"];
  title: string;
  price: string;
  reward: string;
  wish: boolean;
}) {
  const props = { route: emptyRoute, navigation };
  if (id === "create") return <TaskForm {...props} preview={{ title }} />;
  if (id === "habit") return <HabitForm {...props} preview={{ title }} />;
  return (
    <GoalForm
      {...props}
      preview={{ title, price, reward, type: wish ? "wish" : "reward" }}
    />
  );
});

function DemoEnvironment({ children }: PropsWithChildren) {
  return (
    <SafeAreaInsetsContext.Provider value={insets}>
      <SettingsScope value={settings}>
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
  lesson: Lesson;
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
  const id = lesson.id;
  const { showForm, slide, title, price, reward, wish, ...scene } = sceneFrame(
    lesson,
    time,
  );
  const touch = touches[id].find(
    ([, at]) => time >= at - 650 && time <= at + 290,
  );
  const offset = reduced ? 0 : slide;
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
          <DemoEnvironment>
            <TouchContext.Provider
              value={
                touch ? { target: touch[0], offset: time - touch[1] } : null
              }
            >
              <PanelScreen screenKey="example">
                <StoryScene today={today} {...scene} />
              </PanelScreen>
              {showForm && (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      transform: [{ translateY: offset * frameHeight }],
                    },
                  ]}
                >
                  <PanelScreen screenKey="form" previousScreenKey="example">
                    <ExampleScope>
                      <Form
                        id={id}
                        title={title}
                        price={price}
                        reward={reward}
                        wish={wish}
                      />
                    </ExampleScope>
                  </PanelScreen>
                </View>
              )}
            </TouchContext.Provider>
          </DemoEnvironment>
        </View>
      )}
    </View>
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
