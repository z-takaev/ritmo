import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon, type AppIconName } from "../components/AppIcon";
import { IconButton } from "../components/controls";
import { Content, Screen, ui } from "../components/ui";
import {
  guides,
  guideIds,
  summary,
  type GuideId,
  type PlayerLesson,
} from "../help/guides";
import type { RootStackParams } from "../navigation/types";
import { useTheme } from "../theme/ThemeProvider";

const icons: Record<GuideId, AppIconName> = {
  intro: "help",
  planning: "calendar",
  habits: "habits",
  coins: "gift",
  projects: "projects",
  matrix: "matrix",
};

export function HelpScreen({
  navigation,
}: NativeStackScreenProps<RootStackParams, "Help">) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState<GuideId | null>(null);
  function open(guide: GuideId, lessonId?: PlayerLesson["id"]) {
    navigation.navigate("Welcome", { replay: true, guide, lessonId });
  }
  return (
    <Screen top={false} bottom>
      <Content contentStyle={{ gap: 10 }}>
        {guideIds.map((guide) => {
          const { title, lessons, question } = guides[guide];
          const visible = expanded === guide;
          return (
            <View
              key={guide}
              style={[ui.formGroup, { backgroundColor: colors.surface }]}
            >
              <View style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${title}, ${summary(lessons)}`}
                  accessibilityHint="Показать или скрыть примеры"
                  accessibilityState={{ expanded: visible }}
                  onPress={() => setExpanded(visible ? null : guide)}
                  style={({ pressed }) => [
                    styles.topic,
                    { opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <AppIcon name={icons[guide]} color={colors.accentText} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text
                      style={[
                        ui.body,
                        { color: colors.text, fontWeight: "600" },
                      ]}
                    >
                      {title}
                    </Text>
                    <Text style={[ui.caption, { color: colors.secondary }]}>
                      {summary(lessons)}
                    </Text>
                  </View>
                  <AppIcon
                    name={visible ? "collapse" : "expand"}
                    size={18}
                    color={colors.secondary}
                  />
                </Pressable>
                <IconButton
                  icon="play"
                  tone="tinted"
                  label={`Смотреть с начала. ${title}`}
                  onPress={() => open(guide)}
                />
              </View>
              {visible && (
                <View
                  style={{
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderColor: colors.border,
                  }}
                >
                  <ExampleRow title={question} onPress={() => open(guide)} />
                  {lessons.map((lesson) => (
                    <ExampleRow
                      key={lesson.id}
                      title={lesson.title}
                      onPress={() => open(guide, lesson.id)}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </Content>
    </Screen>
  );
}

function ExampleRow({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        styles.example,
        { opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[ui.body, { flex: 1, color: colors.text }]}>{title}</Text>
      <AppIcon name="next" size={16} color={colors.secondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  topic: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
    minHeight: 72,
    paddingVertical: 12,
  },
  example: {
    minHeight: 48,
    paddingVertical: 10,
    paddingLeft: 36,
    paddingRight: 14,
  },
});
