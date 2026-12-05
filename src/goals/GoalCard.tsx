import { useDragActivation } from "../components/DragActivation";
import { Alert } from "react-native";
import { SwipeToDelete } from "../components/SwipeToDelete";
import { useGoals } from "./GoalsProvider";
import { reorderAccessibility } from "../components/ReorderableCollection";
import type { ReorderControls } from "../components/ReorderableCollection";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { type Goal, isAchieved } from "./model";

type Props = {
  controls?: ReorderControls;
  goal: Goal;
  disabled: boolean;
  canBuy: boolean;
  onOpen: () => void;
  onBuy: () => void;
  onProgress: (progress: number) => void;
};
export function GoalCard({
  controls,
  goal,
  disabled,
  canBuy,
  onOpen,
  onBuy,
  onProgress,
}: Props) {
  const { colors } = useTheme();
  const dragActivation = useDragActivation();
  const { remove } = useGoals();
  const achieved = isAchieved(goal);
  return (
    <SwipeToDelete
      label={goal.title}
      backgroundColor="transparent"
      disabled={disabled}
      onDelete={() =>
        void remove(goal.id).catch(() =>
          Alert.alert("Ошибка", "Не удалось удалить цель."),
        )
      }
    >
      <View
        accessible={false}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Pressable
            {...dragActivation}
            accessibilityRole="button"
            accessibilityLabel={`Открыть: ${goal.title}`}
            disabled={disabled}

            {...reorderAccessibility({ ...controls, disabled })}
            onPress={onOpen}
            style={[styles.heading, { flex: 1 }]}
          >
            <View
              style={[styles.icon, { backgroundColor: colors.accentSurface }]}
            >
              <AppIcon
                name={goal.type === "wish" ? "coins" : "goals"}
                size={20}
                color={goal.type === "wish" ? colors.coin : colors.accentText}
              />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              {goal.title}
            </Text>
            <AppIcon name="expand" size={18} color={colors.secondary} />
          </Pressable>
        </View>
        {goal.type === "wish" ? (
          <View style={styles.purchaseRow}>
            <View
              accessible
              accessibilityLabel={`Стоимость: ${goal.price} монет`}
              style={styles.price}
            >
              <AppIcon name="coins" size={16} color={colors.coin} />
              <Text
                numberOfLines={1}
                style={[ui.caption, { color: colors.text, fontWeight: "500" }]}
              >
                {goal.price.toLocaleString("ru-RU")}
              </Text>
            </View>
            <View style={styles.purchaseActions}>
              {goal.repeatable && (
                <Text
                  accessibilityLabel={`Куплено: ${goal.purchaseCount}`}
                  style={[
                    ui.caption,
                    styles.purchaseCount,
                    { color: colors.secondary },
                  ]}
                >
                  ×{goal.purchaseCount}
                </Text>
              )}
              {goal.purchasedAt && !goal.repeatable ? (
                <Text style={[ui.caption, { color: colors.secondary }]}>
                  Куплено
                </Text>
              ) : (
                <Button
                  {...dragActivation}
                  label={canBuy ? "Купить" : "Не хватает монет"}
                  accessibilityLabel={`Купить «${goal.title}» за ${goal.price} монет`}
                  disabled={disabled || !canBuy}
                  onPress={onBuy}
                  tone="secondary"
                />
              )}
            </View>
          </View>
        ) : (
          <>
            <View style={styles.actions}>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text
                  style={[
                    ui.caption,
                    { color: achieved ? colors.accentText : colors.secondary },
                  ]}
                >
                  {achieved ? "Разблокировано" : "Награда"}: {goal.reward}
                </Text>
                <Text style={[ui.caption, { color: colors.secondary }]}>
                  {goal.progress} / {goal.target}
                </Text>
                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel={`Прогресс цели «${goal.title}»`}
                  accessibilityValue={{
                    min: 0,
                    max: goal.target,
                    now: goal.progress,
                  }}
                  style={[styles.track, { backgroundColor: colors.border }]}
                >
                  <View
                    style={[
                      styles.track,
                      {
                        width: `${(goal.progress / goal.target) * 100}%`,
                        backgroundColor: colors.accent,
                      },
                    ]}
                  />
                </View>
              </View>
              {goal.target === 1 ? (
                <Pressable
                  {...dragActivation}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`Выполнение цели: ${goal.title}`}
                  accessibilityState={{ checked: achieved, disabled }}
                  disabled={disabled}
                  onPress={() => onProgress(achieved ? 0 : 1)}
                  style={{
                    minWidth: 48,
                    minHeight: 48,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={achieved ? "checkbox" : "square-outline"}
                    size={23}
                    color={achieved ? colors.accent : colors.secondary}
                    accessible={false}
                  />
                </Pressable>
              ) : (
                <>
                  <Button
                    {...dragActivation}
                    label="−1"
                    accessibilityLabel={`Уменьшить прогресс: ${goal.title}`}
                    disabled={disabled || goal.progress === 0}
                    onPress={() => onProgress(goal.progress - 1)}
                    tone="plain"
                  />
                  <Button
                    {...dragActivation}
                    label="+1"
                    accessibilityLabel={`Увеличить прогресс: ${goal.title}`}
                    disabled={disabled || achieved}
                    onPress={() => onProgress(goal.progress + 1)}
                  />
                </>
              )}
            </View>
          </>
        )}
      </View>
    </SwipeToDelete>
  );
}
const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 0,
    marginBottom: 8,
  },
  heading: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
  },
  purchaseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  price: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  purchaseCount: { flexShrink: 0 },
  purchaseActions: {
    flexDirection: "row",
    flexShrink: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "flex-end",
    columnGap: 16,

    marginLeft: "auto",
  },
  track: { height: 4, borderRadius: 2 },
});
