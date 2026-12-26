import { useDragActivation } from "../components/DragActivation";
import { reorderAccessibility } from "../components/ReorderableCollection";
import type { ReorderControls } from "../components/ReorderableCollection";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { IconButton } from "../components/controls";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { type Goal, isAchieved, isCompletedGoal } from "./model";

type Props = {
  controls?: ReorderControls;
  goal: Goal;
  disabled: boolean;
  canBuy: boolean;
  onOpen: () => void;
  onBuy: () => void;
  onCompleted: (completed: boolean) => void;
};
export function GoalCard({
  controls,
  goal,
  disabled,
  canBuy,
  onOpen,
  onBuy,
  onCompleted,
}: Props) {
  const { colors } = useTheme();
  const dragActivation = useDragActivation();
  const achieved = isAchieved(goal);
  const isPurchase = goal.type === "wish";
  const rewardTitle = isPurchase ? goal.title : goal.reward;
  const rewardType = isPurchase ? "Награда за монеты" : "Награда за достижение";
  const completedLabel = isPurchase ? "Награда куплена" : "Цель выполнена";
  const status = isCompletedGoal(goal) ? `. ${completedLabel}` : "";
  return (
    <View
      accessible={false}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Pressable
          {...dragActivation}
          accessibilityRole="button"
          accessibilityLabel={`Открыть: ${rewardTitle}. ${rewardType}${status}`}
          disabled={disabled}
          {...reorderAccessibility({ ...controls, disabled })}
          onPress={onOpen}
          style={[styles.heading, { flex: 1 }]}
        >
          <View
            style={[
              styles.icon,
              {
                backgroundColor:
                  isPurchase
                    ? colors.goalActionBackground
                    : colors.accentSurface,
              },
            ]}
          >
            <AppIcon
              name={isPurchase ? "shoppingBag" : "trophy"}
              size={20}
              color={isPurchase ? colors.coin : colors.accentText}
            />
          </View>
          <Text
            numberOfLines={2}
            ellipsizeMode="tail"
            style={[styles.title, { color: colors.text }]}
          >
            {rewardTitle}
          </Text>
        </Pressable>
        <IconButton
          icon="edit"
          tone="plain"
          compact
          label={`Редактировать: ${rewardTitle}`}
          disabled={disabled}
          onPress={onOpen}
        />
      </View>
      {isPurchase ? (
        <View style={styles.purchaseRow}>
          <View
            accessible
            accessibilityLabel={`${goal.purchasedAt && !goal.repeatable ? "Куплено. " : ""}Стоимость: ${goal.price} монет`}
            style={styles.priceSummary}
          >
            <View style={styles.price}>
              <AppIcon name="coins" size={16} color={colors.coin} />
              <Text
                numberOfLines={1}
                style={[ui.caption, { color: colors.text, fontWeight: "500" }]}
              >
                {goal.price.toLocaleString("ru-RU")}
              </Text>
            </View>
          </View>
          <View style={styles.purchaseActions}>
            {goal.repeatable && (
              <Text
                accessibilityLabel={`Куплено: ${goal.purchaseCount}`}
                style={[
                  ui.caption,
                  styles.purchaseCount,
                  {
                    color: colors.secondary,
                    backgroundColor: colors.background,
                  },
                ]}
              >
                ×{goal.purchaseCount}
              </Text>
            )}
            <Button
              {...dragActivation}
              label={
                goal.purchasedAt && !goal.repeatable ? "Отменить" : "Купить"
              }
              accessibilityLabel={
                goal.purchasedAt && !goal.repeatable
                  ? `Отменить покупку «${goal.title}» с возвратом монет`
                  : `Купить «${goal.title}» за ${goal.price} монет`
              }
              disabled={
                disabled || (!(goal.purchasedAt && !goal.repeatable) && !canBuy)
              }
              touchHint={
                goal.purchasedAt && !goal.repeatable ? undefined : "buy"
              }
              onPress={onBuy}
              tone={
                goal.purchasedAt && !goal.repeatable
                  ? "secondary"
                  : canBuy && !disabled
                    ? "goal"
                    : "secondary"
              }
            />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          <Text
            numberOfLines={2}
            style={[ui.caption, { flex: 1, minWidth: 0, color: colors.secondary }]}
          >
            {goal.title}
          </Text>
          <Button
            {...dragActivation}
            touchHint={achieved ? undefined : "claim"}
            label={achieved ? "Отменить" : "Выполнить"}
            tone={achieved || disabled ? "secondary" : "goal"}
            accessibilityLabel={`${achieved ? "Отменить выполнение цели" : "Выполнить цель"}: ${goal.title}`}
            disabled={disabled}
            onPress={() => onCompleted(!achieved)}
          />
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    paddingHorizontal: 14,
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
    fontWeight: "500",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
  },
  purchaseRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  priceSummary: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  price: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  purchaseCount: {
    flexShrink: 0,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 12,
    lineHeight: 18,
    fontVariant: ["tabular-nums"],
  },
  purchaseActions: {
    flexDirection: "row",
    flexShrink: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "flex-end",
    columnGap: 8,

    marginLeft: "auto",
  },
});
