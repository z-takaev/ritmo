import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useRef, useState } from "react";
import { BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { RitmoMark } from "../components/RitmoMark";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { LessonPlayer } from "../help/LessonPlayer";
import { guides, startPage, summary } from "../help/guides";
import type { RootStackParams } from "../navigation/types";
import { WelcomeRepository } from "../help/welcomeRepository";
import { useTheme } from "../theme/ThemeProvider";
import { typography } from "../theme/tokens";

export function WelcomeScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "Welcome">) {
  const database = useSQLiteContext();
  const { colors } = useTheme();
  const replay = route.params?.replay;
  const guide = route.params?.guide ?? "intro";
  const [page, setPage] = useState(() =>
    startPage(guide, route.params?.lessonId),
  );
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const { lessons, question, description, overview, practice } = guides[guide];
  const lesson = lessons[page - 1];
  const final = page > lessons.length;
  const endOfReplay = replay && guide === "intro" && page === lessons.length;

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
        await new WelcomeRepository(database).finishWelcome();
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
    if (page > 0) setPage(page - 1);
    else void finish();
    return true;
  }, [finish, page]);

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
                {guides[guide].title} · {page} из {lessons.length}
              </Text>
              <Button
                tone="plain"
                label={replay ? "Закрыть" : "Пропустить"}
                onPress={() => void finish()}
                disabled={saving}
              />
            </View>
            <View style={styles.steps}>
              {lessons.map((item, i) => (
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
              <RitmoMark size={72} />
              <Text
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
                style={[
                  typography.title,
                  { color: colors.text, textAlign: "center" },
                ]}
              >
                {final ? "Теперь ваша очередь!" : question}
              </Text>
              <Text
                style={[
                  typography.body,
                  { color: colors.secondary, textAlign: "center" },
                ]}
              >
                {final ? practice : description}
              </Text>
              {!final && (
                <>
                  {overview && (
                    <View
                      style={[
                        styles.overview,
                        { backgroundColor: colors.surface },
                      ]}
                    >
                      {overview.map(([icon, text]) => (
                        <View key={icon} style={styles.benefit}>
                          <AppIcon name={icon} color={colors.accentText} />
                          <Text
                            style={[
                              typography.body,
                              { flex: 1, color: colors.text },
                            ]}
                          >
                            {text}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                  <Text
                    style={[typography.caption, { color: colors.accentText }]}
                  >
                    {summary(lessons)}
                  </Text>
                </>
              )}
            </View>
            <Button
              size="form"
              tone="primary"
              label={
                final
                  ? replay
                    ? "К темам"
                    : "Добавить первую задачу"
                  : "Как это работает?"
              }
              disabled={saving}
              onPress={() => (final ? void finish(!replay) : setPage(1))}
            />
            {!(final && replay) && (
              <Button
                tone="plain"
                label={
                  final
                    ? "Перейти к делам"
                    : replay
                      ? "К темам"
                      : "Начать самостоятельно"
                }
                disabled={saving}
                onPress={() => void finish()}
              />
            )}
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
          <Button size="form" label="Назад" onPress={back} disabled={saving} />
          {lesson && (
            <Button
              size="form"
              tone="primary"
              label={endOfReplay ? "Готово" : "Далее"}
              disabled={saving}
              onPress={() => {
                if (endOfReplay) void finish();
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
  overview: { width: "100%", padding: 16, gap: 16, borderRadius: 16 },
  benefit: { flexDirection: "row", alignItems: "center", gap: 12 },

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
    paddingVertical: 16,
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
