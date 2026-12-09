import {
  Animated,
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useEffect, useRef, useState } from "react";
import { AppIcon } from "../components/AppIcon";
import { ui } from "../components/ui";
import { useReducedNavigationMotion } from "../navigation/motion";
import { useAnimatedBalance } from "../coins/useAnimatedBalance";
import { useTheme } from "../theme/ThemeProvider";

export function OnboardingDemo({
  step,
  taskCompleted,
  habitCompleted,
  onCompleteTask,
  onCompleteHabit,
}: {
  step: number;
  taskCompleted: boolean;
  habitCompleted: boolean;
  onCompleteTask: () => void;
  onCompleteHabit: () => void;
}) {
  const { colors } = useTheme();
  const reducedMotion = useReducedNavigationMotion();
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => subscription.remove();
  }, []);
  const appearance = useRef(new Animated.Value(1)).current;
  const balance = useAnimatedBalance(
    (Number(taskCompleted) + Number(habitCompleted)) * 10,
    active,
  );
  useEffect(() => {
    appearance.setValue(reducedMotion || !active ? 1 : 0);
    const transition = Animated.timing(appearance, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    });
    if (!reducedMotion && active) transition.start();
    return () => transition.stop();
  }, [appearance, step, reducedMotion, active]);
  const completed = step === 0 ? taskCompleted : habitCompleted;
  return (
    <Animated.View style={[styles.demo, { opacity: appearance }]}>
      <View style={styles.demoHeading}>
        <Text style={[ui.caption, { color: colors.secondary }]}>Пример</Text>
        <View
          accessible
          accessibilityLabel={`Демонстрационный баланс: ${(Number(taskCompleted) + Number(habitCompleted)) * 10} монет`}
          style={[
            styles.balance,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <AppIcon name="coins" color={colors.coin} size={20} />
          <Text style={[ui.sectionTitle, { color: colors.text }]}>
            {balance}
          </Text>
        </View>
      </View>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {step < 2 ? (
          <>
            <View style={styles.task}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={
                  step === 0
                    ? "Выполнить пример задачи «Прочитать 10 страниц»"
                    : "Выполнить пример привычки «Читать каждый день»"
                }
                accessibilityHint="Учебная отметка. Реальные задачи и монеты не изменятся."
                accessibilityState={{ checked: completed, disabled: completed }}
                disabled={completed}
                onPress={step === 0 ? onCompleteTask : onCompleteHabit}
                style={({ pressed }) => [
                  styles.checkTouch,
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <View
                  style={[
                    styles.check,
                    {
                      borderColor: completed
                        ? colors.accentText
                        : colors.secondary,
                      backgroundColor: completed
                        ? colors.accentText
                        : "transparent",
                    },
                  ]}
                >
                  {completed && (
                    <AppIcon name="check" size={17} color={colors.background} />
                  )}
                </View>
              </Pressable>
              <View style={styles.taskText}>
                <Text
                  style={[
                    ui.body,
                    {
                      color: colors.text,
                      textDecorationLine: completed ? "line-through" : "none",
                    },
                  ]}
                >
                  {step === 0 ? "Прочитать 10 страниц" : "Читать каждый день"}
                </Text>
                <Text style={[ui.caption, { color: colors.secondary }]}>
                  {step === 0 ? "Сегодня" : "Привычка · каждый день"}
                </Text>
              </View>
            </View>
            {step === 1 && (
              <View
                accessible
                accessibilityLabel="Пример расписания: каждый день недели"
                style={styles.week}
              >
                {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(
                  (day, index) => (
                    <View
                      key={day}
                      style={[
                        styles.day,
                        {
                          backgroundColor:
                            index < (habitCompleted ? 4 : 3)
                              ? colors.accentSurface
                              : colors.background,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          {
                            color:
                              index < (habitCompleted ? 4 : 3)
                                ? colors.accentText
                                : colors.secondary,
                          },
                        ]}
                      >
                        {day}
                      </Text>
                    </View>
                  ),
                )}
              </View>
            )}
            <Text
              accessibilityLiveRegion="polite"
              style={[
                ui.caption,
                styles.result,
                { color: completed ? colors.accentText : colors.secondary },
              ]}
            >
              {completed
                ? "+10 монет · Отличный шаг!"
                : "Нажмите на кружок — получите 10 монет"}
            </Text>
          </>
        ) : (
          <View style={styles.reward}>
            <View
              style={[
                styles.gift,
                { backgroundColor: colors.goalActionBackground },
              ]}
            >
              <AppIcon name="gift" color={colors.goalActionText} size={32} />
            </View>
            <Text
              style={[ui.sectionTitle, styles.centered, { color: colors.text }]}
            >
              Вечер любимой игры
            </Text>
            <View style={styles.price}>
              <AppIcon name="coins" size={22} color={colors.coin} />
              <Text style={[ui.sectionTitle, { color: colors.text }]}>
                50 монет
              </Text>
            </View>
            <Text
              style={[ui.caption, styles.centered, { color: colors.secondary }]}
            >
              Вы сами выбираете награду и её стоимость
            </Text>
          </View>
        )}
      </View>
      <Text style={[ui.caption, styles.centered, { color: colors.secondary }]}>
        {step === 2
          ? "Свои награды можно добавить в разделе «Цели»"
          : "Это учебный пример. Ваши данные не меняются."}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  demo: { gap: 12, width: "100%" },
  demoHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  balance: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  card: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 16 },
  task: { flexDirection: "row", alignItems: "center", gap: 4 },
  taskText: { flex: 1, gap: 4, paddingVertical: 4 },
  checkTouch: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  check: {
    width: 23,
    height: 23,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  result: { textAlign: "center" },
  week: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 4,
  },
  day: { borderRadius: 8, padding: 6, minWidth: 28, alignItems: "center" },
  dayText: { fontSize: 12, lineHeight: 18 },
  reward: { alignItems: "center", gap: 16, paddingVertical: 12 },
  gift: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  price: { flexDirection: "row", alignItems: "center", gap: 8 },
  centered: { textAlign: "center" },
});
