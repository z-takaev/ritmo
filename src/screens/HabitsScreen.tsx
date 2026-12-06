import { useCoins } from "../coins/CoinsProvider";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { View } from "react-native";

import { FloatingAddButton } from "../components/FloatingAddButton";
import { ReorderableCollection } from "../components/ReorderableCollection";
import { EmptyState, LoadState, Screen } from "../components/ui";
import { HabitRow } from "../habits/HabitRow";
import { useHabits } from "../habits/HabitsProvider";
import type { RootStackParams } from "../navigation/types";
import { useToday } from "../tasks/useToday";

export function HabitsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { habits, loading, error, busy, reload, reorder } = useHabits();
  const coins = useCoins();
  const today = useToday();
  return (
    <Screen top={false}>
      <ReorderableCollection
        onRefresh={async () => {
          await Promise.all([reload(), coins.reload()]);
        }}
        items={loading || error ? [] : habits}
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
            <EmptyState
              title="Пока нет привычек"
              description="Нажмите «+», чтобы добавить привычку."
            />
          ) : (
            <View />
          )
        }
        renderRow={(habit, controls) => (
          <HabitRow
            habit={habit}
            date={today}
            today={today}
            isFirst={controls.isFirst}
            isLast={controls.isLast}
            interactionDisabled={controls.disabled}
            canMoveUp={controls.canMoveUp}
            canMoveDown={controls.canMoveDown}
            onMove={controls.onMove}
            onOpen={() =>
              navigation.navigate("HabitDetail", { habitId: habit.id })
            }
          />
        )}
      />
      <FloatingAddButton
        label="Создать привычку"
        disabled={busy || loading || !!error}
        onPress={() => {
          navigation.navigate("HabitForm");
        }}
      />
    </Screen>
  );
}
