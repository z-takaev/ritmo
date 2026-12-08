import { useDragActivation } from "../components/DragActivation";
import { reorderAccessibility } from "../components/ReorderableCollection";
import type { ReorderControls } from "../components/ReorderableCollection";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { IconButton } from "../components/controls";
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
  const fulfilled =
    goal.type === "wish"
      ? !!goal.purchasedAt || goal.purchaseCount > 0
      : achieved;
  return (
    <View
      accessible={false}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: fulfilled ? colors.accentText : colors.border,
        },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Pressable
          {...dragActivation}
          accessibilityRole="button"
          accessibilityLabel={`Открыть: ${goal.title}${fulfilled ? (goal.type === "wish" ? ". Награда куплена" : ". Цель выполнена") : ""}`}
          disabled={disabled}
          {...reorderAccessibility({ ...controls, disabled })}
          onPress={onOpen}
          style={[styles.heading, { flex: 1 }]}
        >
          <View
            style={[styles.icon, { backgroundColor: colors.accentSurface }]}
          >
            <AppIcon
              name={
                fulfilled ? "check" : goal.type === "wish" ? "gift" : "goals"
              }
              size={20}
              color={
                !fulfilled && goal.type === "wish"
                  ? colors.coin
                  : colors.accentText
              }
            />
          </View>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[styles.title, { color: colors.text }]}
          >
            {goal.title}
          </Text>
        </Pressable>
        <IconButton
          icon="edit"
          compact
          label={`Редактировать: ${goal.title}`}
          disabled={disabled}
          onPress={onOpen}
        />
      </View>
      {goal.type === "wish" ? (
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
              onPress={onBuy}
              selected={!!goal.purchasedAt && !goal.repeatable}
              tone={
                goal.purchasedAt && !goal.repeatable
                  ? "secondary"
                  : canBuy && !disabled
                    ? "primary"
                    : "secondary"
              }
            />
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
                Награда: {goal.reward}
              </Text>
            </View>

            <Button
              {...dragActivation}
              label={achieved ? "Отменить" : "Выполнить"}
              tone={achieved || disabled ? "secondary" : "primary"}
              selected={achieved}
              accessibilityLabel={`${achieved ? "Отменить выполнение цели" : "Выполнить цель"}: ${goal.title}`}
              disabled={disabled}
              onPress={() => onCompleted(!achieved)}
            />
          </View>
        </>
      )}
    </View>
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
