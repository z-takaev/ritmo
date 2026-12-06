import { OrbitEmptyState } from "../components/OrbitEmptyState";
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
import { type Goal } from "../goals/model";
import type { RootStackParams } from "../navigation/types";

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
    Alert.alert(
      "Купить награду?",
      `${goal.title}\nСписать ${goal.price} монет?`,
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Купить",
          onPress: () =>
            void run(() => purchase(goal.id, goal.price, requestKey)),
        },
      ],
    );
  };
  return (
    <Screen top={false}>
      <ReorderableCollection
        onRefresh={async () => {
          await Promise.all([reload(), coins.reload()]);
        }}
        items={
          loading || error
            ? []
            : goals.filter((goal) => !goal.deadline || goal.deadline >= today)
        }
        busy={busy}
        onReorder={reorder}
        header={
          <View style={{ gap: 16 }}>
            <LoadState
              loading={loading}
              error={error}
              retry={() => void reload()}
            />
          </View>
        }
        empty={
          !loading && !error ? (
            <OrbitEmptyState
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
        renderRow={(goal, controls) => (
          <GoalCard
            goal={goal}
            disabled={busy || controls.disabled}
            controls={controls}
            canBuy={
              !coins.loading && !coins.error && coins.balance >= goal.price
            }
            onOpen={() => navigation.navigate("GoalForm", { goalId: goal.id })}
            onBuy={() => buy(goal)}
            onCompleted={(completed) =>
              void run(() => setProgress(goal.id, completed ? goal.target : 0))
            }
          />
        )}
      />
      <FloatingAddButton
        label="Создать цель"
        disabled={busy || loading || !!error}
        onPress={() => navigation.navigate("GoalForm")}
      />
    </Screen>
  );
}
