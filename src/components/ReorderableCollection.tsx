import {
  useCallback,
  useContext,
  createContext,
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
  FlatList,
  type AccessibilityActionEvent,
} from "react-native";
import DragList, { type DragListRenderItemInfo } from "react-native-draglist";
import { useTheme } from "../theme/ThemeProvider";
import {
  DragActivationContext,
  DragInteractionContext,
} from "./DragActivation";
import { moveListItem, moveListItemWithinGroup } from "./listOrdering";
import { usePullToRefresh } from "./usePullToRefresh";
import { useTourScroll } from "../onboarding/TourTarget";
import type { TourSection } from "../onboarding/steps";

export type ReorderControls = {
  disabled: boolean;
  isFirst: boolean;
  isLast: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove?: (direction: -1 | 1) => void;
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
  isFirst,
  isLast,
  disabled,
  prepare,
  release,
  render,
  move,
}: {
  info: DragListRenderItemInfo<Item>;
  isFirst: boolean;
  isLast: boolean;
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
        if (disabled || (isFirst && isLast)) return;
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
    [isFirst, isLast, disabled, onDragStart, onDragEnd, prepare, release],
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
          isFirst,
          isLast,
          canMoveUp: !isFirst,
          canMoveDown: !isLast,
          onMove: (direction) => move(index, direction),
        })}
      </Pressable>
    </DragActivationContext.Provider>
  );
}
export const StaticListContext = createContext(false);
export function ReorderableCollection<Item extends Identified>({
  items,
  busy,
  onReorder,
  renderRow,
  header,
  empty,
  onRefresh,
  reorderGroup,

  reorderable = true,
  tourSection,
}: {
  reorderable?: boolean;
  tourSection?: TourSection;
  items: Item[];
  busy: boolean;
  onReorder: (ids: readonly number[]) => Promise<void>;
  renderRow: RowRenderer<Item>;
  header?: ReactElement;
  empty: ReactElement;
  onRefresh?: () => Promise<void>;
  // null — неподвижный заголовок; сортировка действует только внутри группы.
  reorderGroup?: (item: Item) => string | null;
}) {
  const staticList = useContext(StaticListContext);
  const [pendingItems, setPendingItems] = useState<Item[] | null>(null);
  const listRef = useRef<FlatList<Item>>(null);
  useTourScroll(tourSection, () =>
    listRef.current?.scrollToOffset({ offset: 0, animated: false }),
  );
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
  const saveOrder = async (data: Item[], group?: string) => {
    if (!reorderable || busy || pendingItems) return;
    const ids = data
      .filter((item) => group === undefined || reorderGroup?.(item) === group)
      .map((item) => item.id);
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
  const reorder = (from: number, to: number) => {
    if (!reorderGroup) return saveOrder(moveListItem(visible, from, to));
    const group = reorderGroup(visible[from]);
    if (group === null) return;
    const data = moveListItemWithinGroup(visible, from, to, reorderGroup);
    if (data.every((item, index) => item.id === visible[index].id)) return;
    return saveOrder(data, group);
  };
  const move = (index: number, direction: -1 | 1) => {
    const to = index + direction;
    if (dragging || to < 0 || to >= visible.length) return;
    void reorder(index, to);
  };
  return (
    <DragInteractionContext.Provider value={dragging}>
      <View style={styles.container}>
        <DragList<Item>
          ref={listRef}
          data={visible}
          scrollEnabled={!staticList}
          initialNumToRender={12}
          maxToRenderPerBatch={8}
          windowSize={7}
          updateCellsBatchingPeriod={32}
          // При смене позиции пересоздаём ячейку: смещение жеста не
          // должно сохраняться на её новом месте после отпускания.
          keyExtractor={(item, index) => `${item.id}:${index}`}
          containerStyle={styles.list}
          style={styles.list}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
          alwaysBounceVertical
          ListHeaderComponent={
            header ? <View style={styles.header}>{header}</View> : undefined
          }
          ListEmptyComponent={empty}
          onDragBegin={begin}
          onDragEnd={finish}
          onReordered={reorder}
          renderItem={(info) => {
            const group = reorderGroup?.(info.item);
            if (!reorderable || group === null)
              return renderRow(info.item, {
                disabled: busy || dragging || !!pendingItems,
                isFirst: info.index === 0,
                isLast: info.index === visible.length - 1,
                canMoveUp: false,
                canMoveDown: false,
                onMove: undefined,
              });
            const first =
              info.index === 0 ||
              (reorderGroup && reorderGroup(visible[info.index - 1]) !== group);
            const last =
              info.index === visible.length - 1 ||
              (reorderGroup && reorderGroup(visible[info.index + 1]) !== group);
            return (
              <SortableRow
                info={info}
                isFirst={!!first}
                isLast={!!last}
                disabled={busy || !!pendingItems}
                prepare={prepare}
                release={release}
                render={renderRow}
                move={move}
              />
            );
          }}
        />
      </View>
    </DragInteractionContext.Provider>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, minWidth: 0, marginHorizontal: 12 },
  list: { flex: 1 },
  content: { flexGrow: 1, paddingTop: 4, paddingBottom: 96 },
  header: { marginBottom: 12 },
});
