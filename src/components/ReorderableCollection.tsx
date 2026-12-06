import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
} from "react-native";
import DragList, { type DragListRenderItemInfo } from "react-native-draglist";
import { useTheme } from "../theme/ThemeProvider";
import {
  DragActivationContext,
  DragInteractionContext,
} from "./DragActivation";
import { moveListItem } from "./listOrdering";
import { usePullToRefresh } from "./usePullToRefresh";

export type ReorderControls = {
  disabled: boolean;
  isFirst: boolean;
  isLast: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
};
export function reorderAccessibility({
  canMoveUp,
  canMoveDown,
  onMove,
  disabled,
}: Partial<ReorderControls>) {
  if (!onMove) return {};
  return {
    accessibilityHint:
      "Удерживайте и перетащите для изменения порядка. Доступны действия поднять и опустить.",
    accessibilityActions: [
      ...(canMoveUp ? [{ name: "moveUp", label: "Поднять" }] : []),
      ...(canMoveDown ? [{ name: "moveDown", label: "Опустить" }] : []),
    ],
    onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => {
      if (disabled) return;
      if (nativeEvent.actionName === "moveUp" && canMoveUp) onMove(-1);
      if (nativeEvent.actionName === "moveDown" && canMoveDown) onMove(1);
    },
  };
}
type Identified = { id: number };
type RowRenderer<Item> = (
  item: Item,
  controls: ReorderControls,
) => ReactElement;

function SortableRow<Item extends Identified>({
  info,
  count,
  disabled,
  prepare,
  release,
  render,
  move,
}: {
  info: DragListRenderItemInfo<Item>;
  count: number;
  disabled: boolean;
  prepare: () => void;
  release: () => void;
  render: RowRenderer<Item>;
  move: (index: number, direction: -1 | 1) => void;
}) {
  const { item, index, isActive, onDragStart, onDragEnd } = info;
  const { colors } = useTheme();
  const activation = useMemo(
    () => ({
      delayLongPress: 500,
      onLongPress: () => {
        if (disabled || count < 2) return;
        // Отключаем native-свайп до того, как JS-responder захватит движение.
        prepare();
        onDragStart();
      },
      onPressOut: () => {
        // Pressable получает press-out и при передаче responder родительскому
        // списку. Даём списку сначала выполнить onPanResponderGrant.
        queueMicrotask(() => {
          onDragEnd();
          release();
        });
      },
    }),
    [count, disabled, onDragStart, onDragEnd, prepare, release],
  );
  return (
    <DragActivationContext.Provider value={activation}>
      <Pressable
        accessible={false}
        {...activation}
        style={{
          alignSelf: "stretch",
          borderRadius: 12,
          backgroundColor: isActive ? colors.accentSurface : "transparent",
          elevation: isActive ? 5 : 0,
          opacity: isActive ? 0.9 : 1,
        }}
      >
        {render(item, {
          disabled,
          isFirst: index === 0,
          isLast: index === count - 1,
          canMoveUp: index > 0,
          canMoveDown: index < count - 1,
          onMove: (direction) => move(index, direction),
        })}
      </Pressable>
    </DragActivationContext.Provider>
  );
}
export function ReorderableCollection<Item extends Identified>({
  items,
  busy,
  onReorder,
  renderRow,
  header,
  empty,
  onRefresh,
}: {
  items: Item[];
  busy: boolean;
  onReorder: (ids: readonly number[]) => Promise<void>;
  renderRow: RowRenderer<Item>;
  header: ReactElement;
  empty: ReactElement;
  onRefresh?: () => Promise<void>;
}) {
  const [pendingItems, setPendingItems] = useState<Item[] | null>(null);
  const [dragging, setDragging] = useState(false);
  const captured = useRef(false);
  const prepare = useCallback(() => {
    captured.current = false;
    setDragging(true);
  }, []);
  const release = useCallback(() => {
    if (!captured.current) setDragging(false);
  }, []);
  const begin = useCallback(() => {
    captured.current = true;
  }, []);
  const finish = useCallback(() => {
    captured.current = false;
    setDragging(false);
  }, []);
  const refreshControl = usePullToRefresh(
    onRefresh,
    busy || dragging || !!pendingItems,
  );
  // Один снимок данных до завершения записи: busy/reload провайдера
  // не должны повторно сбрасывать геометрию уже отпущенной карточки.
  const visible = pendingItems ?? items;
  const saveOrder = async (data: Item[]) => {
    if (busy || pendingItems) return;
    const ids = data.map((item) => item.id);
    setPendingItems(data);
    try {
      await onReorder(ids);
    } catch {
      Alert.alert(
        "Не удалось сохранить порядок",
        "Порядок восстановлен. Повторите попытку.",
      );
    } finally {
      setPendingItems(null);
    }
  };
  const move = (index: number, direction: -1 | 1) => {
    const to = index + direction;
    if (dragging || to < 0 || to >= visible.length) return;
    void saveOrder(moveListItem(visible, index, to));
  };
  return (
    <DragInteractionContext.Provider value={dragging}>
      <View style={styles.container}>
        <DragList<Item>
          data={visible}
          // При смене позиции пересоздаём ячейку: смещение жеста не
          // должно сохраняться на её новом месте после отпускания.
          keyExtractor={(item, index) => `${item.id}:${index}`}
          containerStyle={styles.list}
          style={styles.list}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
          alwaysBounceVertical
          ListHeaderComponent={<View style={styles.header}>{header}</View>}
          ListEmptyComponent={empty}
          onDragBegin={begin}
          onDragEnd={finish}
          onReordered={(from, to) => saveOrder(moveListItem(visible, from, to))}
          renderItem={(info) => (
            <SortableRow
              info={info}
              count={visible.length}
              disabled={busy || !!pendingItems}
              prepare={prepare}
              release={release}
              render={renderRow}
              move={move}
            />
          )}
        />
      </View>
    </DragInteractionContext.Provider>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, minWidth: 0, marginHorizontal: 16 },
  list: { flex: 1 },
  content: { flexGrow: 1, paddingTop: 16, paddingBottom: 96 },
  header: { marginBottom: 16 },
});
