import { useEffect, useState } from "react";
import { useSQLiteContext } from "expo-sqlite";
import { OnboardingRepository } from "./src/onboarding/repository";
import { NotificationsProvider } from "./src/notifications/NotificationsProvider";
import { OnboardingProvider } from "./src/onboarding/OnboardingProvider";
import { ProjectsProvider, useProjects } from "./src/projects/ProjectsProvider";
import { FeedbackProvider } from "./src/components/FeedbackProvider";
import { View } from "react-native";
import { StartupScreen } from "./src/components/AppBoundary";
import { hideStartupSplash } from "./src/components/startup";
import { useTasks } from "./src/tasks/TasksProvider";
import { useHabits } from "./src/habits/HabitsProvider";
import { useGoals } from "./src/goals/GoalsProvider";
import { useCoins } from "./src/coins/CoinsProvider";
import { CompletionAudioProvider } from "./src/tasks/CompletionAudioProvider";
import { DataSession } from "./src/database/DataSession";
import { SettingsProvider } from "./src/settings/SettingsProvider";
import { RemindersProvider } from "./src/reminders/RemindersProvider";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AppBoundary } from "./src/components/AppBoundary";
import { DatabaseProvider } from "./src/database/DatabaseProvider";
import { AppNavigator } from "./src/navigation/AppNavigator";
import { GoalsProvider } from "./src/goals/GoalsProvider";
import { CoinsProvider } from "./src/coins/CoinsProvider";
import { TasksProvider } from "./src/tasks/TasksProvider";
import { HabitsProvider } from "./src/habits/HabitsProvider";
import { ThemeProvider, useTheme } from "./src/theme/ThemeProvider";

function Application() {
  const { isDark } = useTheme();
  const database = useSQLiteContext();
  const [welcome, setWelcome] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    void new OnboardingRepository(database).welcomePending().then(
      (pending) => {
        if (active) setWelcome(pending);
      },
      () => {
        if (active) setWelcome(false);
      },
    );
    return () => {
      active = false;
    };
  }, [database]);
  const tasks = useTasks();
  const habits = useHabits();
  const goals = useGoals();
  const coins = useCoins();
  const projects = useProjects();
  if (
    welcome === null ||
    tasks.loading ||
    habits.loading ||
    goals.loading ||
    coins.loading ||
    projects.loading
  )
    return <StartupScreen />;
  return (
    <View style={{ flex: 1 }} onLayout={hideStartupSplash}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <AppNavigator welcome={welcome} />
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppBoundary>
            <DatabaseProvider>
              <DataSession>
                <SettingsProvider>
                  <CoinsProvider>
                    <FeedbackProvider>
                      <CompletionAudioProvider>
                        <TasksProvider>
                          <ProjectsProvider>
                            <HabitsProvider>
                              <GoalsProvider>
                                <RemindersProvider>
                                  <NotificationsProvider>
                                    <OnboardingProvider>
                                      <Application />
                                    </OnboardingProvider>
                                  </NotificationsProvider>
                                </RemindersProvider>
                              </GoalsProvider>
                            </HabitsProvider>
                          </ProjectsProvider>
                        </TasksProvider>
                      </CompletionAudioProvider>
                    </FeedbackProvider>
                  </CoinsProvider>
                </SettingsProvider>
              </DataSession>
            </DatabaseProvider>
          </AppBoundary>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
