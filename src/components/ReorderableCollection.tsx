import type { ReactElement } from 'react';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import ReorderableList, {
  reorderItems,
  useIsActive,
  useReorderableDrag,
} from 'react-native-reorderable-list';
import { runOnJS, useReducedMotion } from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';

export type ReorderControls = {
  drag: () => void;
  disabled: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
};
type Identified = { id: number };
type RowRenderer<Item> = (
  item: Item,
  controls: ReorderControls,
) => ReactElement;
function SortableRow<Item extends Identified>({
  item,
  index,
  count,
  disabled,
  render,
  move,
}: {
  item: Item;
  index: number;
  count: number;
  disabled: boolean;
  render: RowRenderer<Item>;
  move: (index: number, direction: -1 | 1) => void;
}) {
  const drag = useReorderableDrag();
  const active = useIsActive();
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignSelf: 'stretch',
        backgroundColor: active ? colors.accentSurface : colors.surface,
      }}
    >
      {render(item, {
        drag,
        disabled,
        canMoveUp: index > 0,
        canMoveDown: index < count - 1,
        onMove: (direction) => move(index, direction),
      })}
    </View>
  );
}
export function ReorderableCollection<Item extends Identified>({
  items,
  busy,
  onReorder,
  renderRow,
  header,
  empty,
}: {
  items: Item[];
  busy: boolean;
  onReorder: (ids: readonly number[]) => Promise<void>;
  renderRow: RowRenderer<Item>;
  header: ReactElement;
  empty: ReactElement;
}) {
  const [pendingIds, setPendingIds] = useState<number[] | null>(null);
  const [dragging, setDragging] = useState(false);
  const reducedMotion = useReducedMotion();
  const byId = new Map(items.map((item) => [item.id, item]));
  const visible = pendingIds
    ? pendingIds
        .map((id) => byId.get(id))
        .filter((item): item is Item => !!item)
    : items;
  const saveOrder = (data: Item[]) => {
    if (busy || pendingIds) return;
    const ids = data.map((item) => item.id);
    setPendingIds(ids);
    void onReorder(ids)
      .catch(() =>
        Alert.alert(
          'Не удалось сохранить порядок',
          'Порядок восстановлен. Повторите попытку.',
        ),
      )
      .finally(() => setPendingIds(null));
  };
  const move = (index: number, direction: -1 | 1) => {
    const to = index + direction;
    if (dragging || to < 0 || to >= visible.length) return;
    saveOrder(reorderItems(visible, index, to));
  };
  return (
    <View style={styles.container}>
      <ReorderableList<Item>
        data={visible}
        keyExtractor={(item) => String(item.id)}
        style={styles.list}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<View style={styles.header}>{header}</View>}
        ListEmptyComponent={empty}
        shouldUpdateActiveItem
        dragEnabled={!busy && !pendingIds}
        panActivateAfterLongPress={200}
        cellAnimations={{ opacity: 1, transform: [] }}
        animationDuration={reducedMotion ? 0 : 160}
        onDragStart={() => {
          'worklet';
          runOnJS(setDragging)(true);
        }}
        onDragEnd={() => {
          'worklet';
          runOnJS(setDragging)(false);
        }}
        onReorder={({ from, to }) => {
          if (from !== to) saveOrder(reorderItems(visible, from, to));
        }}
        renderItem={({ item, index }) => (
          <SortableRow
            item={item}
            index={index}
            count={visible.length}
            disabled={dragging || !!pendingIds}
            render={renderRow}
            move={move}
          />
        )}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, minWidth: 0, marginHorizontal: 16 },
  list: { flex: 1 },
  content: { paddingTop: 16, paddingBottom: 96 },
  header: { marginBottom: 16 },
});
