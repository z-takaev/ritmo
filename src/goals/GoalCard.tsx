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
  return (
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
              name={goal.type === "wish" ? "gift" : "goals"}
              size={20}
              color={goal.type === "wish" ? colors.coin : colors.accentText}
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
            {goal.purchasedAt && !goal.repeatable && (
              <View style={styles.status}>
                <AppIcon name="check" size={12} color={colors.accentText} />
                <Text
                  style={{
                    fontSize: 12,
                    lineHeight: 16,
                    color: colors.secondary,
                  }}
                >
                  Куплено
                </Text>
              </View>
            )}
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
            <Button
              {...dragActivation}
              label={
                goal.purchasedAt && !goal.repeatable
                  ? "Отменить покупку"
                  : "Купить"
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
              tone={
                goal.purchasedAt && !goal.repeatable
                  ? "plain"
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
                {achieved ? "Разблокировано" : "Награда"}: {goal.reward}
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
  status: { flexDirection: "row", alignItems: "center", gap: 4 },
  purchaseRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  priceSummary: { gap: 2, flexShrink: 0 },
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
    flexWrap: "wrap",
    minWidth: 0,
    alignItems: "center",
    justifyContent: "flex-end",
    columnGap: 4,

    marginLeft: "auto",
  },
});
