import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  memo,
  useCallback,
  useState,
  type ComponentRef,
  type Ref,
} from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import type { Task } from "../tasks/model";
import { useTheme } from "../theme/ThemeProvider";
import { MatrixTaskRow, type MatrixDragHandlers } from "./MatrixTaskRow";
import { matrixQuadrants } from "./model";

type Quadrant = (typeof matrixQuadrants)[number];
export const MatrixQuadrantView = memo(function MatrixQuadrantView({
  quadrant,
  active,
  disabled,
  draggedId,
  dragging,
  hovered,
  handlers,
  today,
  cellRef,
  onLayout,
  reserveAddButton,
}: {
  quadrant: Quadrant;
  active: Task[];
  disabled: boolean;
  draggedId?: number;
  dragging: boolean;
  hovered: boolean;
  handlers: MatrixDragHandlers;
  today: string;
  cellRef: Ref<ComponentRef<typeof View>>;
  onLayout: () => void;
  reserveAddButton: boolean;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { colors } = useTheme();
  // На коротком экране оставляем для прокрутки хотя бы одну полную строку.
  const [listHeight, setListHeight] = useState(0);
  const inset = reserveAddButton
    ? Math.min(72, Math.max(0, listHeight - 88))
    : 0;
  const renderTask = useCallback(
    ({ item }: { item: Task }) => (
      <MatrixTaskRow
        task={item}
        today={today}
        disabled={disabled}
        dragging={draggedId === item.id}
        handlers={handlers}
        onEdit={() => navigation.navigate("TaskForm", { taskId: item.id })}
        onMove={() => navigation.navigate("MatrixMove", { taskId: item.id })}
      />
    ),
    [today, disabled, draggedId, handlers, navigation],
  );
  const color = colors[quadrant.color];
  return (
    <View
      ref={cellRef}
      collapsable={false}
      onLayout={onLayout}
      testID={`matrix-quadrant-${quadrant.value}`}
      style={[
        styles.cell,
        {
          backgroundColor: hovered ? colors.accentSurface : colors.surface,
          borderColor: hovered ? colors.accentText : "transparent",
          borderWidth: hovered ? 2 : 1,
          padding: hovered ? 0 : 1,
        },
      ]}
    >
      <View
        style={styles.header}
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${quadrant.numeral}. ${quadrant.label}. Активных задач: ${active.length}`}
      >
        <View style={[styles.badge, { backgroundColor: color }]}>
          <Text
            maxFontSizeMultiplier={1.5}
            style={[styles.numeral, { color: colors.background }]}
          >
            {quadrant.numeral}
          </Text>
        </View>
        <Text style={[styles.heading, { color }]}>
          {hovered ? `↓ ${quadrant.label}` : quadrant.label}
        </Text>
      </View>
      {!active.length ? (
        <View style={styles.empty}>
          <Text
            style={[
              ui.caption,
              { color: colors.secondary, textAlign: "center" },
            ]}
          >
            Нет задач
          </Text>
        </View>
      ) : (
        <View
          style={styles.list}
          onLayout={
            reserveAddButton
              ? (event) => setListHeight(event.nativeEvent.layout.height)
              : undefined
          }
        >
          <FlatList
            style={[styles.list, { marginBottom: inset }]}
            data={active}
            keyExtractor={(task) => String(task.id)}
            renderItem={renderTask}
            scrollEnabled={!dragging}
            nestedScrollEnabled
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            windowSize={5}
            contentContainerStyle={{
              paddingBottom: reserveAddButton ? 88 - inset : 8,
            }}
          />
        </View>
      )}
    </View>
  );
});
const styles = StyleSheet.create({
  cell: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    borderRadius: 16,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 56,
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  numeral: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    includeFontPadding: false,
  },
  heading: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    includeFontPadding: false,
  },
  list: { flex: 1, minHeight: 0 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
  },
});
