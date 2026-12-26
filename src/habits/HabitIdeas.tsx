import { Fragment, useEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { AppIcon, type AppIconName } from "../components/AppIcon";
import { BottomSheet } from "../components/BottomSheet";
import { RowDivider } from "../components/controls";
import { Button, ui } from "../components/ui";
import { DifficultyBadge } from "../tasks/DifficultyBadge";
import { difficultyLabels } from "../tasks/model";
import { useTheme } from "../theme/ThemeProvider";
import { control, spacing } from "../theme/tokens";
import {
  ideaCategories,
  ideaSchedule,
  ideaSections,
  type HabitIdea,
  type IdeaCategory,
} from "./ideas";

const icons: Record<IdeaCategory, AppIconName> = {
  "Спорт и активность": "activity",
  "Питание и вода": "leaf",
  "Сон и режим дня": "clock",
  Саморазвитие: "book",
  "Ментальное здоровье": "heart",
  Продуктивность: "goals",
  "Дом и уход за собой": "home",
  Финансы: "coins",
  "Отказ от вредных привычек": "ban",
};

export function IdeasButton({
  visible,
  onPress,
}: {
  visible: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: reducedMotion ? 0 : 140,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [opacity, reducedMotion, visible]);

  return (
    <Animated.View
      style={{ opacity }}
      pointerEvents={visible ? "auto" : "none"}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Идеи привычек"
        disabled={!visible}
        onPress={onPress}
        style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}
      >
        <AppIcon name="idea" color={colors.accentText} size={16} />
        <Text
          style={[
            ui.caption,
            {
              color: colors.accentText,
              fontWeight: "500",
              includeFontPadding: false,
            },
          ]}
        >
          Идеи
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function HabitIdeas({
  onClose,
  onSelect,
}: {
  onClose: () => void;
  onSelect: (idea: HabitIdea) => void;
}) {
  const { colors } = useTheme();
  const [category, setCategory] = useState<IdeaCategory | "Все">("Все");
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  return (
    <BottomSheet
      title="Идеи привычек"
      icon="idea"
      scrollable={false}
      onClose={onClose}
    >
      <ScrollView
        horizontal
        style={{ flexGrow: 0, flexShrink: 0 }}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categories}
      >
        {(["Все", ...ideaCategories] as const).map((name) => (
          <Button
            key={name}
            label={name}
            selected={category === name}
            onPress={() => setCategory(name)}
          />
        ))}
      </ScrollView>
      <ScrollView key={category} contentContainerStyle={ui.stack}>
        {ideaSections(category).map(({ title, items }) => (
          <View key={title} style={{ gap: spacing.sm }}>
            {category === "Все" && (
              <Text
                accessibilityRole="header"
                style={[ui.sectionTitle, { color: colors.text }]}
              >
                {title}
              </Text>
            )}
            <View
              style={[ui.formGroup, { backgroundColor: colors.background }]}
            >
              {items.map((idea, index) => {
                const schedule = ideaSchedule(idea.weekdays);
                const repeat = idea.repeatable ? " · Многоразовая" : "";
                return (
                  <Fragment key={idea.title}>
                    {index > 0 && <RowDivider />}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${idea.title}. ${schedule}${repeat}. Уровень сложности: ${difficultyLabels[idea.difficulty]}`}
                      accessibilityHint="Заполнить форму привычки"
                      onPress={() => onSelect(idea)}
                      style={({ pressed }) => [
                        styles.item,
                        { opacity: pressed ? 0.65 : 1 },
                      ]}
                    >
                      <AppIcon
                        name={icons[idea.category]}
                        size={control.icon}
                        color={colors.accentText}
                      />
                      <View style={styles.labels}>
                        <Text style={[ui.body, { color: colors.text }]}>
                          {idea.title}
                        </Text>
                        <View style={ui.row}>
                          <Text
                            style={[
                              styles.schedule,
                              { color: colors.secondary },
                            ]}
                          >
                            {schedule}
                            {repeat}
                          </Text>
                          <DifficultyBadge difficulty={idea.difficulty} />
                        </View>
                      </View>
                      <AppIcon name="next" size={16} color={colors.secondary} />
                    </Pressable>
                  </Fragment>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  action: {
    minHeight: control.touch,
    minWidth: control.touch,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  categories: { gap: spacing.sm },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  labels: { flex: 1, gap: 2 },
  schedule: { fontSize: 13, lineHeight: 18, flexShrink: 1 },
});
