import { MainHeader } from "./MainHeader";
import { memo } from "react";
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
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { AllTasksScreen } from "../screens/AllTasksScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { TaskFormScreen } from "../screens/TaskFormScreen";
import { CoinHistoryScreen } from "../screens/CoinHistoryScreen";
import { CoinSettingsScreen } from "../screens/CoinSettingsScreen";
import { TasksScreen } from "../screens/TasksScreen";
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

type RootTabs = {
  Tasks: undefined;
  Habits: undefined;
  Goals: undefined;
  Profile: undefined;
};
const Tab = createBottomTabNavigator<RootTabs>();
const Stack = createNativeStackNavigator<RootStackParams>();

function MainTabs() {
  const reducedMotion = useReducedNavigationMotion();
  const { width } = useWindowDimensions();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  return (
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
                  outputRange: reducedMotion ? [0, 0, 0] : [-width, 0, width],
                }),
              },
            ],
          },
        }),
        header: ({ options, route }) => (
          <MainHeader
            title={options.title ?? route.name}
            onAllTasks={
              route.name === "Tasks"
                ? () => navigation.navigate("AllTasks")
                : undefined
            }
            onSettings={() => navigation.navigate("Settings")}
          />
        ),
      }}
    >
      <Tab.Screen
        name="Tasks"
        component={TasksScreen}
        options={{ title: "Задачи" }}
      />
      <Tab.Screen
        name="Habits"
        component={HabitsScreen}
        options={{ title: "Привычки" }}
      />
      <Tab.Screen
        name="Goals"
        component={GoalsScreen}
        options={{ title: "Цели" }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: "Профиль" }}
      />
    </Tab.Navigator>
  );
}

export const AppNavigator = memo(function AppNavigator() {
  const reducedMotion = useReducedNavigationMotion();
  const { colors, isDark } = useTheme();
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer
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
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
          animation: reducedMotion ? "none" : "slide_from_right",
          animationDuration: navigationDuration,
        }}
      >
        <Stack.Screen
          name="Main"
          component={MainTabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AllTasks"
          component={AllTasksScreen}
          options={{ title: "Все задачи" }}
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
    </NavigationContainer>
  );
});
