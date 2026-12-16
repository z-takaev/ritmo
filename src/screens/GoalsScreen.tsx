import { useMemo, useState } from "react";
import { ListDisclosure } from "../components/controls";
import { EmptyList } from "../components/EmptyList";
import { useToday } from "../tasks/useToday";
import { ReorderableCollection } from "../components/ReorderableCollection";
import { randomUUID } from "expo-crypto";
import { GoalCard } from "../goals/GoalCard";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, View } from "react-native";
import { useCoins } from "../coins/CoinsProvider";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { LoadState, Screen } from "../components/ui";
import { useGoals } from "../goals/GoalsProvider";
import { type Goal, isCompletedGoal } from "../goals/model";
import type { RootStackParams } from "../navigation/types";

type GoalListItem = Goal | { id: -1; section: true };

export function GoalsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const {
    goals,
    loading,
    busy,
    error,
    reload,
    purchase,
    cancelPurchase,
    setProgress,
    reorder,
  } = useGoals();
  const coins = useCoins();
  const today = useToday();
  const [showCompleted, setShowCompleted] = useState(false);
  const available = useMemo(
    () => goals.filter((goal) => !goal.deadline || goal.deadline >= today),
    [goals, today],
  );
  const active = available.filter((goal) => !isCompletedGoal(goal));
  const completed = available.filter(isCompletedGoal);
  const items: GoalListItem[] = [
    ...active,
    ...(completed.length
      ? [
          { id: -1 as const, section: true as const },
          ...(showCompleted ? completed : []),
        ]
      : []),
  ];
  const run = async (operation: () => Promise<void>) => {
    try {
      await operation();
    } catch (error) {
      Alert.alert(
        "Не удалось сохранить",
        error instanceof Error ? error.message : "Повторите попытку.",
      );
    }
  };
  const buy = (goal: Goal) => {
    if (goal.purchasedAt && !goal.repeatable) {
      const operationId = goal.purchaseOperationId;
      if (operationId == null) {
        Alert.alert(
          "Не удалось отменить покупку",
          "Обновите список и повторите попытку.",
        );
        return;
      }
      void run(() => cancelPurchase(goal.id, operationId));
      return;
    }
    const requestKey = randomUUID();
    void run(() => purchase(goal.id, goal.price, requestKey));
  };
  return (
    <Screen top={false}>
      <ReorderableCollection<GoalListItem>
        onRefresh={async () => {
          await Promise.all([reload(), coins.reload()]);
        }}
        items={loading || error ? [] : items}
        busy={busy}
        onReorder={(ids) =>
          reorder(ids.filter((id) => active.some((goal) => goal.id === id)))
        }
        reorderGroup={(item) =>
          "section" in item || isCompletedGoal(item) ? null : "active"
        }
        header={
          loading || error ? (
            <LoadState
              loading={loading}
              error={error}
              retry={() => void reload()}
            />
          ) : undefined
        }
        empty={
          !loading && !error ? (
            <EmptyList
              icon="goals"
              title="Дай идее направление"
              description="Добавь цель с наградой или награду за монеты."
              label="Создать цель"
              disabled={busy || loading || !!error}
              onPress={() => navigation.navigate("GoalForm")}
            />
          ) : (
            <View />
          )
        }
        renderRow={(goal, controls) =>
          "section" in goal ? (
            <ListDisclosure
              label={`Завершённые · ${completed.length}`}
              expanded={showCompleted}
              onPress={() => setShowCompleted(!showCompleted)}
            />
          ) : (
            <GoalCard
              goal={goal}
              disabled={busy || controls.disabled}
              controls={isCompletedGoal(goal) ? undefined : controls}
              canBuy={
                !coins.loading && !coins.error && coins.balance >= goal.price
              }
              onOpen={() =>
                navigation.navigate("GoalForm", { goalId: goal.id })
              }
              onBuy={() => buy(goal)}
              onCompleted={(completed) =>
                void run(() =>
                  setProgress(goal.id, completed ? goal.target : 0),
                )
              }
            />
          )
        }
      />
      <FloatingAddButton
        tourTarget="goal-add"
        label="Создать цель"
        disabled={busy || loading || !!error}
        onPress={() => navigation.navigate("GoalForm")}
      />
    </Screen>
  );
}
