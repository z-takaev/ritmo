import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useReducedNavigationMotion } from "../navigation/motion";
import { groupCorners } from "./ui";
import { useTheme } from "../theme/ThemeProvider";
import { useDragInteraction } from "./DragActivation";

const ACTION_WIDTH = 64;

export function SwipeToDelete({
  children,
  label,
  disabled,
  onDelete,
  onReschedule,
  backgroundColor,
  actionIcon = "trash-outline",
  deleteOnSwipe = false,
  joined = false,
  isFirst = false,
  isLast = false,
}: PropsWithChildren<{
  label: string;
  disabled: boolean;
  onDelete: () => void;
  onReschedule?: () => void;
  backgroundColor?: string;
  deleteOnSwipe?: boolean;
  actionIcon?: "trash-outline" | "close-outline";
  joined?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
}>) {
  const { colors } = useTheme();
  const width = onReschedule ? ACTION_WIDTH * 2 : ACTION_WIDTH;
  const dragging = useDragInteraction();
  const gestureDisabled = disabled || dragging;
  const reducedMotion = useReducedNavigationMotion();
  const [open, setOpen] = useState(false);
  const offset = useSharedValue(0);
  const start = useSharedValue(0);
  const settled = useSharedValue(0);
  const duration = reducedMotion ? 0 : 140;
  useEffect(() => {
    if (gestureDisabled) {
      settled.value = 0;
      offset.value = 0;
      setOpen(false);
    }
  }, [gestureDisabled, offset, settled]);
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(!gestureDisabled)
      .activeOffsetX([-18, 18])
      .failOffsetY([-10, 10])
      .onStart(() => {
        start.value = offset.value;
      })
      .onUpdate((event) => {
        offset.value = Math.max(
          -width,
          Math.min(0, start.value + event.translationX),
        );
      })
      .onEnd((event) => {
        if (deleteOnSwipe && event.translationX < -72) {
          settled.value = 0;
          offset.value = withTiming(0, { duration });
          runOnJS(setOpen)(false);
          runOnJS(onDelete)();
          return;
        }
        const shouldOpen = offset.value + event.velocityX * 0.06 < -width / 2;
        settled.value = shouldOpen ? -width : 0;
        offset.value = withTiming(settled.value, { duration });
        runOnJS(setOpen)(shouldOpen);
      })
      .onFinalize((_event, success) => {
        if (!success) {
          offset.value = withTiming(settled.value, { duration });
        }
      });
    return pan;
  }, [
    width,
    gestureDisabled,
    duration,
    offset,
    start,
    settled,
    deleteOnSwipe,
    onDelete,
  ]);
  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));
  const actionsStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, -offset.value / ACTION_WIDTH),
  }));
  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[
          styles.container,
          {
            marginBottom: joined ? 0 : 4,
            ...groupCorners(isFirst, isLast),
          },
        ]}
      >
        <Animated.View
          style={[styles.actions, { width }, actionsStyle]}
          pointerEvents={open && !gestureDisabled ? "auto" : "none"}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? "auto" : "no-hide-descendants"}
        >
          {onReschedule && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Перенести: ${label}`}
              disabled={gestureDisabled || !open}
              onPress={() => {
                settled.value = 0;
                offset.value = withTiming(0, { duration });
                setOpen(false);
                onReschedule();
              }}
              style={[styles.delete, { backgroundColor: colors.accentText }]}
            >
              <Ionicons
                name="calendar-outline"
                size={23}
                color={colors.surface}
                accessible={false}
              />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Удалить: ${label}`}
            disabled={gestureDisabled || !open}
            onPress={onDelete}
            style={[
              styles.delete,
              { backgroundColor: colors.deleteBackground },
            ]}
          >
            <Ionicons
              name={actionIcon}
              size={23}
              color="#FFFFFF"
              accessible={false}
            />
          </Pressable>
        </Animated.View>
        <Animated.View
          style={[
            { backgroundColor: backgroundColor ?? colors.surface },
            contentStyle,
          ]}
        >
          {children}
          {open && (
            <Pressable
              accessible={false}
              style={StyleSheet.absoluteFill}
              onPress={() => {
                settled.value = 0;
                offset.value = withTiming(0, { duration });
                setOpen(false);
              }}
            />
          )}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
const styles = StyleSheet.create({
  container: { overflow: "hidden" },
  actions: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: "row",
  },
  delete: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
