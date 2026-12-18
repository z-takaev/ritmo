import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useRef, useState } from "react";
import { BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { RitmoMark } from "../components/RitmoMark";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { LessonPlayer } from "../help/LessonPlayer";
import { duration, introduction } from "../help/lessons";
import type { RootStackParams } from "../navigation/types";
import { OnboardingRepository } from "../onboarding/repository";
import { useTheme } from "../theme/ThemeProvider";
import { typography } from "../theme/tokens";

export function WelcomeScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "Welcome">) {
  const database = useSQLiteContext();
  const { colors } = useTheme();
  const replay = route.params?.replay;
  const [page, setPage] = useState(replay ? 1 : 0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const lesson = introduction[page - 1];
  const final = page > introduction.length;

  const finish = useCallback(
    async (createTask = false) => {
      if (busy.current) return;
      if (replay) {
        navigation.goBack();
        return;
      }
      busy.current = true;
      setSaving(true);
      setFailed(false);
      try {
        await new OnboardingRepository(database).finishWelcome();
        navigation.reset(
          createTask
            ? { index: 1, routes: [{ name: "Main" }, { name: "TaskForm" }] }
            : { index: 0, routes: [{ name: "Main" }] },
        );
      } catch {
        busy.current = false;
        setSaving(false);
        setFailed(true);
      }
    },
    [database, navigation, replay],
  );

  const back = useCallback(() => {
    if (busy.current) return true;
    if (page > (replay ? 1 : 0)) setPage(page - 1);
    else void finish();
    return true;
  }, [finish, page, replay]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        back,
      );
      return () => subscription.remove();
    }, [back]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView key={page} contentContainerStyle={styles.content}>
        {lesson ? (
          <>
            <View style={styles.top}>
              <Text style={[typography.caption, { color: colors.secondary }]}>
                Пример {page} из {introduction.length}
              </Text>
              <Button
                tone="plain"
                label={replay ? "Закрыть" : "Пропустить"}
                onPress={() => void finish()}
                disabled={saving}
              />
            </View>
            <View style={styles.steps}>
              {introduction.map((item, i) => (
                <View
                  key={item.id}
                  style={{
                    flex: 1,
                    borderRadius: 3,
                    height: 4,
                    backgroundColor:
                      i < page ? colors.accentText : colors.border,
                  }}
                />
              ))}
            </View>
            <Text
              accessibilityLiveRegion="polite"
              accessibilityRole="header"
              style={[typography.title, { color: colors.text }]}
            >
              {lesson.title}
            </Text>
            <View style={[styles.player, { backgroundColor: colors.surface }]}>
              <LessonPlayer lesson={lesson} />
            </View>
            <Text style={[typography.body, { color: colors.text }]}>
              {lesson.description}
            </Text>
          </>
        ) : (
          <>
            <View style={styles.hero}>
              <RitmoMark size={88} />
              <Text
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
                style={[
                  typography.title,
                  { color: colors.text, textAlign: "center" },
                ]}
              >
                {final ? "Теперь ваша очередь!" : "Добро пожаловать в Ritmo"}
              </Text>
              <Text
                style={[
                  typography.body,
                  { color: colors.secondary, textAlign: "center" },
                ]}
              >
                {final
                  ? "Запишите небольшое дело на сегодня. Когда выполните его, отметьте результат и получите первые монеты."
                  : "Планируйте дела, развивайте привычки и получайте монеты. На них можно купить награды, которые вы сами себе придумали."}
              </Text>
              {!final && (
                <Text
                  style={[typography.caption, { color: colors.accentText }]}
                >
                  {introduction.length} примеров · около{" "}
                  {Math.round(
                    introduction.reduce(
                      (sum, item) => sum + duration(item),
                      0,
                    ) / 1000,
                  )}{" "}
                  сек.
                </Text>
              )}
            </View>
            <Button
              size="form"
              tone="primary"
              label={
                final ? "Создать первую задачу" : "Покажите, как это работает"
              }
              disabled={saving}
              onPress={() => (final ? void finish(true) : setPage(1))}
            />
            <Button
              tone="plain"
              label={final ? "Перейти к делам" : "Начать самостоятельно"}
              disabled={saving}
              onPress={() => void finish()}
            />
          </>
        )}
        {failed && (
          <Text
            accessibilityRole="alert"
            style={[typography.caption, { color: colors.danger }]}
          >
            Не удалось сохранить выбор. Нажмите кнопку ещё раз.
          </Text>
        )}
      </ScrollView>
      {(lesson || final) && (
        <View style={styles.navigation}>
          <Button
            size="form"
            label="Назад"
            onPress={back}
            disabled={saving || (!!replay && page === 1)}
          />
          {lesson && (
            <Button
              size="form"
              tone="primary"
              label={page === introduction.length ? "Готово" : "Далее"}
              disabled={saving}
              onPress={() => {
                if (replay && page === introduction.length) void finish();
                else setPage(page + 1);
              }}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    padding: 20,
    gap: 12,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  hero: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 18,
    paddingVertical: 32,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  navigation: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 8,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  steps: { flexDirection: "row", gap: 6 },
  player: { borderRadius: 20, padding: 8, paddingBottom: 0 },
});
