import { MatrixMoveScreen } from "../screens/MatrixMoveScreen";
import { MatrixScreen } from "../screens/MatrixScreen";
import { SearchScreen } from "../screens/SearchScreen";
import { TourProvider, useOptionalTour } from "../onboarding/TourProvider";
import type { TourSection } from "../onboarding/steps";
import { NotificationsScreen } from "../screens/NotificationsScreen";
import { IconButton } from "../components/controls";
import { ProjectsScreen } from "../screens/ProjectsScreen";
import { ProjectDetailScreen } from "../screens/ProjectDetailScreen";
import { ProjectFormScreen } from "../screens/ProjectFormScreen";
import { WelcomeScreen } from "../screens/WelcomeScreen";
import { AboutScreen } from "../screens/AboutScreen";
import { AddModeScreen } from "../screens/AddModeScreen";
import { TaskDateProvider } from "./TaskDateProvider";
import { SideMenuProvider } from "./SideMenu";
import { MainHeader } from "./MainHeader";
import {
  PanelBackdropProvider,
  PanelScreen,
} from "../components/PanelBackdrop";
import { memo, useCallback, useRef, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SettingsScreen } from "../screens/SettingsScreen";
import { GoalsScreen } from "../screens/GoalsScreen";
import { GoalFormScreen } from "../screens/GoalFormScreen";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
  type NavigationState,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { AllTasksScreen } from "../screens/AllTasksScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { TaskFormScreen } from "../screens/TaskFormScreen";
import { CoinHistoryScreen } from "../screens/CoinHistoryScreen";
import { CoinSettingsScreen } from "../screens/CoinSettingsScreen";
import { TasksScreen } from "../screens/TasksScreen";
import { CalendarScreen } from "../screens/CalendarScreen";
import { HabitsScreen } from "../screens/HabitsScreen";
import { HabitFormScreen } from "../screens/HabitFormScreen";
import { HabitDetailScreen } from "../screens/HabitDetailScreen";
import { useTheme } from "../theme/ThemeProvider";
import { MainTabBar } from "./MainTabBar";
import type { RootStackParams } from "./types";
import { useWindowDimensions } from "react-native";
import {
  navigationDuration,
  navigationEasing,
  useReducedNavigationMotion,
} from "./motion";

import { navigationItems, type RootTabs } from "./items";

const Tab = createBottomTabNavigator<RootTabs>();
const Stack = createNativeStackNavigator<RootStackParams>();

const mainScreens = {
  Tasks: TasksScreen,
  Calendar: CalendarScreen,
  Matrix: MatrixScreen,
  Projects: ProjectsScreen,
  Habits: HabitsScreen,
  Goals: GoalsScreen,
  Profile: ProfileScreen,
  AllTasks: AllTasksScreen,
  Settings: SettingsScreen,
};

function MainTabs() {
  const systemReducedMotion = useReducedNavigationMotion();
  const tour = useOptionalTour();
  const reducedMotion = systemReducedMotion || tour?.step != null;
  const { width } = useWindowDimensions();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  return (
    <TaskDateProvider>
      <SideMenuProvider
        onSearch={() => navigation.navigate("Search")}
        onNotifications={() => navigation.navigate("Notifications")}
        onHelp={() => navigation.navigate("Welcome", { replay: true })}
        onAbout={() => navigation.navigate("About")}
        onNavigate={(screen) => navigation.navigate("Main", { screen })}
      >
        <Tab.Navigator
          initialRouteName="Tasks"
          tabBar={(props) => <MainTabBar {...props} />}
          screenOptions={{
            headerShown: true,
            animation: reducedMotion ? "none" : "shift",
            transitionSpec: {
              animation: "timing",
              config: {
                duration: reducedMotion ? 0 : navigationDuration,
                easing: navigationEasing,
              },
            },
            sceneStyleInterpolator: ({ current }) => ({
              sceneStyle: {
                transform: [
                  {
                    translateX: current.progress.interpolate({
                      inputRange: [-1, 0, 1],
                      outputRange: reducedMotion
                        ? [0, 0, 0]
                        : [-width, 0, width],
                    }),
                  },
                ],
              },
            }),
            header: ({ route }) => <MainHeader section={route.name} />,
          }}
        >
          {navigationItems.map((item) => (
            <Tab.Screen
              key={item.name}
              name={item.name}
              component={mainScreens[item.name]}
              options={{ title: item.title }}
            />
          ))}
        </Tab.Navigator>
      </SideMenuProvider>
    </TaskDateProvider>
  );
}

export const AppNavigator = memo(function AppNavigator({
  welcome,
}: {
  welcome: boolean;
}) {
  const navigationRef = useNavigationContainerRef<RootStackParams>();
  const [navigationReady, setNavigationReady] = useState(false);
  const origin = useRef<NavigationState | undefined>(undefined);
  const beginTour = useCallback(() => {
    const state = navigationRef.getRootState();
    if (!state) return;
    origin.current = state;
    const main = state.routes.find((route) => route.name === "Main");
    if (main) navigationRef.resetRoot({ ...state, index: 0, routes: [main] });
    else navigationRef.resetRoot({ index: 0, routes: [{ name: "Main" }] });
  }, [navigationRef]);
  const navigateTour = useCallback(
    (section: TourSection) => {
      navigationRef.navigate("Main", { screen: section });
    },
    [navigationRef],
  );
  const restoreTour = useCallback(() => {
    if (origin.current) navigationRef.resetRoot(origin.current);
    origin.current = undefined;
  }, [navigationRef]);
  const reducedMotion = useReducedNavigationMotion();
  const { colors, isDark } = useTheme();
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => setNavigationReady(true)}
      theme={{
        ...baseTheme,
        colors: {
          ...baseTheme.colors,
          primary: colors.accent,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
        },
      }}
    >
      <TourProvider
        begin={beginTour}
        navigateTo={navigateTour}
        restore={restoreTour}
        ready={navigationReady}
      >
        <PanelBackdropProvider>
          <Stack.Navigator
            initialRouteName={welcome ? "Welcome" : "Main"}
            screenLayout={({ children, route, navigation }) => {
              const routes = navigation.getState().routes;
              const index = routes.findIndex(
                (screen) => screen.key === route.key,
              );
              return (
                <PanelScreen
                  screenKey={route.key}
                  previousScreenKey={routes[index - 1]?.key}
                >
                  {children}
                </PanelScreen>
              );
            }}
            screenOptions={({ navigation, route }) => ({
              headerRight:
                route.name === "Search" || route.name === "Notifications"
                  ? undefined
                  : () => (
                      <IconButton
                        icon="search"
                        label="Поиск"
                        tone="plain"
                        onPress={() => navigation.navigate("Search")}
                      />
                    ),
              headerStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerTitleStyle: { fontWeight: "600", fontSize: 21 },
              headerTintColor: colors.text,
              contentStyle: { backgroundColor: colors.background },
              animation: reducedMotion ? "none" : "slide_from_right",
              animationDuration: navigationDuration,
            })}
          >
            <Stack.Screen
              name="Welcome"
              component={WelcomeScreen}
              options={{ headerShown: false, gestureEnabled: false }}
            />
            <Stack.Screen
              name="Main"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Search"
              component={SearchScreen}
              options={{ title: "Поиск" }}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ title: "Уведомления" }}
            />
            <Stack.Screen
              name="ProjectDetail"
              component={ProjectDetailScreen}
              options={{ title: "Проект" }}
            />
            <Stack.Screen
              name="ProjectForm"
              component={ProjectFormScreen}
              options={{
                presentation: "transparentModal",
                animation: reducedMotion ? "none" : "slide_from_bottom",
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
              }}
            />
            <Stack.Screen
              name="About"
              component={AboutScreen}
              options={{ title: "О приложении" }}
            />
            <Stack.Screen
              name="AddMode"
              component={AddModeScreen}
              options={{
                presentation: "transparentModal",
                animation: reducedMotion ? "none" : "fade",
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
              }}
            />
            <Stack.Screen
              name="MatrixMove"
              component={MatrixMoveScreen}
              options={{
                presentation: "transparentModal",
                animation: reducedMotion ? "none" : "slide_from_bottom",
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
              }}
            />
            <Stack.Screen
              name="TaskForm"
              component={TaskFormScreen}
              options={({ route }) => ({
                presentation: "transparentModal",
                animation: reducedMotion ? "none" : "slide_from_bottom",
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
                title:
                  route.params?.taskId !== undefined
                    ? "Изменить задачу"
                    : "Новая задача",
              })}
            />
            <Stack.Screen
              name="HabitDetail"
              component={HabitDetailScreen}
              options={{ title: "Привычка" }}
            />
            <Stack.Screen
              name="HabitForm"
              component={HabitFormScreen}
              options={{
                presentation: "transparentModal",
                animation: reducedMotion ? "none" : "slide_from_bottom",
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
              }}
            />
            <Stack.Screen
              name="GoalForm"
              component={GoalFormScreen}
              options={{
                presentation: "transparentModal",
                animation: reducedMotion ? "none" : "slide_from_bottom",
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
              }}
            />
            <Stack.Screen
              name="CoinHistory"
              component={CoinHistoryScreen}
              options={{ title: "История монет" }}
            />
            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{ title: "Настройки" }}
            />
            <Stack.Screen
              name="CoinSettings"
              component={CoinSettingsScreen}
              options={{ title: "Тарифы монет" }}
            />
          </Stack.Navigator>
        </PanelBackdropProvider>
      </TourProvider>
    </NavigationContainer>
  );
});
