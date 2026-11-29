import { randomUUID } from "expo-crypto";
import { GoalCard } from "../goals/GoalCard";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, FlatList, View } from "react-native";
import { BalancePanel } from "../coins/BalancePanel";
import { useCoins } from "../coins/CoinsProvider";
import { FloatingAddButton } from "../components/FloatingAddButton";
import { EmptyState, LoadState, Screen, ui } from "../components/ui";
import { useGoals } from "../goals/GoalsProvider";
import { type Goal } from "../goals/model";
import type { RootStackParams } from "../navigation/types";

export function GoalsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { goals, loading, busy, error, reload, purchase, setProgress } =
    useGoals();
  const coins = useCoins();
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
      <FlatList
        data={loading || error ? [] : goals}
        keyExtractor={(goal) => String(goal.id)}
        contentContainerStyle={[ui.content, { gap: 12, paddingBottom: 88 }]}
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            <BalancePanel
              onHistory={() => navigation.navigate("CoinHistory")}
            />
            <LoadState
              loading={loading}
              error={error}
              retry={() => void reload()}
            />
          </View>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <EmptyState
              title="Здесь пока пусто"
              description="Нажмите «+», чтобы добавить цель с наградой или награду за монеты."
            />
          ) : undefined
        }
        renderItem={({ item: goal }) => (
          <GoalCard
            goal={goal}
            disabled={busy}
            canBuy={
              !coins.loading && !coins.error && coins.balance >= goal.price
            }
            onOpen={() => navigation.navigate("GoalForm", { goalId: goal.id })}
            onBuy={() => buy(goal)}
            onProgress={(progress) =>
              void run(() => setProgress(goal.id, progress))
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
