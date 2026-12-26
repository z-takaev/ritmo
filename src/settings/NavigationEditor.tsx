import { useReducedNavigationMotion } from "../navigation/motion";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppIcon, type AppIconName } from "../components/AppIcon";
import { reorderAccessibility } from "../components/ReorderableCollection";
import { moveListItem } from "../components/listOrdering";
import { SwitchRow } from "../components/controls";
import { ui } from "../components/ui";
import { control, spacing } from "../theme/tokens";
import { useTheme } from "../theme/ThemeProvider";
import {
  navigationDragPreview,
  type NavigationRowLayout,
} from "./navigationOrdering";

type Item<Name extends string> = {
  name: Name;
  title: string;
  icon: AppIconName;
};

// Небольшой список без вложенной прокрутки. Соседи освобождают место до отпускания.
export function NavigationEditor<Name extends string>({
  items,
  value,
  limit = items.length,
  groupHidden = false,
  disabled,
  onChange,
  onDragging,
}: {
  items: readonly Item<Name>[];
  value: Name[];
  limit?: number;
  groupHidden?: boolean;
  disabled: boolean;
  onChange: (value: Name[]) => Promise<void>;
  onDragging: (dragging: boolean) => void;
}) {
  const { colors } = useTheme();
  const reducedMotion = useReducedNavigationMotion();
  const [active, setActive] = useState<Name | null>(null);
  const [placeholder, setPlaceholder] = useState<{
    top: number;
    height: number;
  } | null>(null);
  const [pendingOrder, setPendingOrder] = useState<Name[] | null>(null);
  const translation = useRef(new Animated.Value(0)).current;
  const offsets = useRef<Record<string, Animated.Value>>({});
  const layouts = useRef<Record<string, NavigationRowLayout>>({});
  const current = useRef({ value, disabled, onChange, onDragging });
  current.current = { value, disabled, onChange, onDragging };
  const dragged = useRef<Name | null>(null);
  const responderActive = useRef(false);
  const target = useRef(-1);
  const saving = useRef(false);
  useEffect(
    () => () => {
      translation.stopAnimation();
      Object.values(offsets.current).forEach((offset) =>
        offset.stopAnimation(),
      );
      if (dragged.current !== null) current.current.onDragging(false);
    },
    [translation],
  );
  const offsetFor = (name: Name) =>
    (offsets.current[name] ??= new Animated.Value(0));
  const save = async (order: Name[]) => {
    if (saving.current || current.current.disabled) return;
    saving.current = true;
    setPendingOrder(order);
    try {
      await current.current.onChange(order);
    } catch {
      Alert.alert("Не удалось сохранить порядок", "Попробуйте ещё раз.");
    } finally {
      saving.current = false;
      setPendingOrder(null);
    }
  };
  const finish = (distance: number, commit: boolean) => {
    const name = dragged.current;
    const state = current.current;
    const preview =
      name === null
        ? null
        : navigationDragPreview(state.value, layouts.current, name, distance);
    dragged.current = null;
    responderActive.current = false;
    translation.setValue(0);
    Object.values(offsets.current).forEach((offset) => {
      offset.stopAnimation();
      offset.setValue(0);
    });
    setActive(null);
    setPlaceholder(null);
    state.onDragging(false);
    if (
      commit &&
      preview &&
      preview.order.some((entry, index) => entry !== state.value[index])
    )
      void save(preview.order);
  };
  const move = (distance: number) => {
    const name = dragged.current;
    if (name === null) return;
    const preview = navigationDragPreview(
      current.current.value,
      layouts.current,
      name,
      distance,
    );
    if (!preview) return;
    translation.setValue(preview.translation);
    const index = preview.order.indexOf(name);
    if (target.current === index) return;
    target.current = index;
    setPlaceholder({ top: preview.placeholderTop, height: preview.height });
    for (const entry of preview.order) {
      if (entry !== name)
        Animated.timing(offsetFor(entry), {
          toValue: preview.offsets[entry],
          duration: reducedMotion ? 0 : 120,
          useNativeDriver: true,
        }).start();
    }
  };
  const handlers = useRef({ move, finish });
  handlers.current = { move, finish };
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          dragged.current !== null && Math.abs(gesture.dy) > 4,
        onPanResponderGrant: () => {
          responderActive.current = true;
        },
        onPanResponderMove: (_, gesture) => handlers.current.move(gesture.dy),
        onPanResponderRelease: (_, gesture) =>
          handlers.current.finish(gesture.dy, true),
        onPanResponderTerminate: () => handlers.current.finish(0, false),
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );
  const locked = disabled || pendingOrder !== null;
  const visible = pendingOrder ?? value;
  const hidden = items.filter((item) => !visible.includes(item.name));
  const atLimit = visible.length >= limit;
  return (
    <View style={{ gap: 4 }}>
      {value.length > 1 && (
        <Text style={[ui.caption, { color: colors.secondary }]}>
          Для переноса удерживайте ручку справа.
        </Text>
      )}
      <View {...responder.panHandlers}>
        {placeholder && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: placeholder.top,
              height: placeholder.height,
              borderRadius: 10,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: colors.accent,
              backgroundColor: colors.accentSurface,
            }}
          />
        )}
        {visible.map((name, index) => {
          const item = items.find((entry) => entry.name === name)!;
          return (
            <Animated.View
              key={name}
              onLayout={({ nativeEvent: { layout } }) => {
                layouts.current[name] = layout;
              }}
              style={[
                styles.row,
                {
                  zIndex: active === name ? 2 : 0,
                  elevation: active === name ? 6 : 0,
                  shadowColor: "#000",
                  shadowOpacity: active === name ? 0.15 : 0,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 3 },
                  borderColor: active === name ? colors.accent : "transparent",
                  backgroundColor:
                    active === name ? colors.accentSurface : colors.surface,
                  transform: [
                    {
                      translateY:
                        active === name ? translation : offsetFor(name),
                    },
                  ],
                },
              ]}
            >
              <View style={styles.option}>
                <SwitchRow
                  variant="contained"
                  icon={item.icon}
                  label={item.title}
                  accessibilityLabel={`Показывать: ${item.title}`}
                  disabled={locked || active !== null}
                  value
                  onValueChange={() =>
                    void save(value.filter((entry) => entry !== name))
                  }
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Изменить порядок: ${item.title}`}
                {...reorderAccessibility({
                  disabled: locked,
                  canMoveUp: index > 0,
                  canMoveDown: index < value.length - 1,
                  onMove: (direction) =>
                    void save(moveListItem(value, index, index + direction)),
                })}
                disabled={locked || value.length < 2}
                delayLongPress={500}
                onLongPress={() => {
                  dragged.current = name;
                  target.current = -1;
                  setActive(name);
                  onDragging(true);
                  move(0);
                }}
                onPressOut={() => {
                  queueMicrotask(() => {
                    if (dragged.current === name && !responderActive.current)
                      handlers.current.finish(0, false);
                  });
                }}
                style={styles.handle}
              >
                <AppIcon
                  name="reorder"
                  size={20}
                  color={active === name ? colors.accentText : colors.secondary}
                />
              </Pressable>
            </Animated.View>
          );
        })}
        {groupHidden && hidden.length > 0 && (
          <Text
            style={[
              ui.caption,
              {
                color: colors.text,
                fontWeight: "500",
                marginTop: spacing.md,
                marginBottom: spacing.xs,
              },
            ]}
          >
            Скрытые
          </Text>
        )}
        {hidden.map((item) => (
          <View key={item.name} style={styles.row}>
            <View style={styles.option}>
              <SwitchRow
                variant="contained"
                icon={item.icon}
                label={item.title}
                value={false}
                disabled={locked || active !== null || atLimit}
                onValueChange={() => void save([...value, item.name])}
              />
            </View>
            <View style={styles.handle} />
          </View>
        ))}
      </View>
      {atLimit && hidden.length > 0 && (
        <Text style={[ui.caption, { color: colors.secondary }]}>
          Чтобы добавить вкладку, сначала отключите одну из выбранных.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: control.radius,
    borderWidth: 1,
    borderColor: "transparent",
    marginHorizontal: -1,
  },
  option: { flex: 1 },
  handle: {
    width: control.touch,
    minHeight: control.touch,
    alignItems: "center",
    justifyContent: "center",
  },
});
