import { useCallback, useRef, useState, type ComponentRef } from "react";
import { BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { OnboardingDemo } from "../onboarding/OnboardingDemo";
import { useOnboarding } from "../onboarding/OnboardingProvider";
import { useToday } from "../tasks/useToday";
import { useTheme } from "../theme/ThemeProvider";

const steps = [
  {
    title: "Освободите голову от дел",
    description: "Записывайте задачи и планируйте их на удобный день.",
  },
  {
    title: "Замечайте свой прогресс",
    description:
      "Выполняйте задачи и привычки, получайте монеты и следите за прогрессом.",
  },
  {
    title: "Выбирайте награды для себя",
    description:
      "Назначайте свои награды и обменивайте на них заработанные монеты.",
  },
] as const;

export function OnboardingScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "Onboarding">) {
  const { colors } = useTheme();
  const { finish } = useOnboarding();
  const today = useToday();
  const [step, setStep] = useState(0);
  const [taskCompleted, setTaskCompleted] = useState(false);
  const [habitCompleted, setHabitCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const leave = useCallback(
    async (createTask = false) => {
      if (saving.current) return;
      saving.current = true;
      setBusy(true);
      setError(null);
      try {
        await finish();
        if (createTask) {
          navigation.reset({
            index: 1,
            routes: [
              { name: "Main", params: { screen: "Tasks" } },
              { name: "TaskForm", params: { initialDate: today } },
            ],
          });
        } else if (route.params?.replay && navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.replace("Main", { screen: "Tasks" });
        }
      } catch {
        setError("Не удалось сохранить знакомство. Попробуйте ещё раз.");
        saving.current = false;
        setBusy(false);
      }
    },
    [finish, navigation, route.params?.replay, today],
  );
  const changeStep = useCallback((next: number) => {
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (!saving.current) {
            if (step > 0) changeStep(step - 1);
            else void leave();
          }
          return true;
        },
      );
      return () => subscription.remove();
    }, [changeStep, leave, step]),
  );

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <Text style={[ui.sectionTitle, { color: colors.accentText }]}>
            Ritmo
          </Text>
          <Button
            label="Пропустить"
            tone="plain"
            disabled={busy}
            onPress={() => void leave()}
          />
        </View>
        <View style={styles.main}>
          <View style={styles.intro}>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={[ui.title, styles.centered, { color: colors.text }]}
            >
              {steps[step].title}
            </Text>
            <Text
              style={[ui.body, styles.centered, { color: colors.secondary }]}
            >
              {steps[step].description}
            </Text>
          </View>
          <OnboardingDemo
            step={step}
            taskCompleted={taskCompleted}
            habitCompleted={habitCompleted}
            onCompleteTask={() => setTaskCompleted(true)}
            onCompleteHabit={() => setHabitCompleted(true)}
          />
        </View>
        <View style={styles.footer}>
          <View
            accessible
            accessibilityLabel={`Шаг ${step + 1} из 3`}
            style={styles.progress}
          >
            {[0, 1, 2].map((index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  {
                    width: index === step ? 24 : 8,
                    backgroundColor:
                      index === step ? colors.accentText : colors.border,
                  },
                ]}
              />
            ))}
          </View>
          {error && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {error}
            </Text>
          )}
          <Button
            label={
              busy
                ? "Сохранение…"
                : step === 2
                  ? "Добавить первую задачу"
                  : "Продолжить"
            }
            tone="primary"
            size="form"
            disabled={busy}
            onPress={() =>
              step === 2 ? void leave(true) : changeStep(step + 1)
            }
          />
          {step === 2 && (
            <Button
              label="Перейти в приложение"
              tone="plain"
              disabled={busy}
              onPress={() => void leave()}
            />
          )}
          {step > 0 && (
            <Button
              label="Назад"
              tone="plain"
              disabled={busy}
              onPress={() => changeStep(step - 1)}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    padding: 24,
    gap: 24,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  main: { flexGrow: 1, justifyContent: "center", gap: 32, paddingVertical: 16 },
  intro: { gap: 12 },
  centered: { textAlign: "center" },
  footer: { gap: 4 },
  progress: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 32,
    marginBottom: 12,
  },
  dot: { height: 8, borderRadius: 4 },
});
