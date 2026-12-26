import { TouchHint, GesturePreview, GesturePointer } from "../help/TouchHint";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useReducedNavigationMotion } from "../navigation/motion";
import { control, spacing } from "../theme/tokens";
import { AppIcon } from "./AppIcon";
import { groupCorners } from "./ui";
import { useTheme } from "../theme/ThemeProvider";
import { useDragInteraction } from "./DragActivation";

const NOTIFICATION_WIDTH = 64;

export function SwipeToDelete({
  children,
  label,
  disabled,
  onDelete,
  onReschedule,
  onEdit,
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
  onEdit?: () => void;
  backgroundColor?: string;
  deleteOnSwipe?: boolean;
  actionIcon?: "trash-outline" | "close-outline";
  joined?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
}>) {
  const { colors } = useTheme();
  const preview = useContext(GesturePreview);
  const compact = actionIcon === "trash-outline";
  const actionWidth = compact ? control.touch : NOTIFICATION_WIDTH;
  const secondaryAction = onEdit ?? onReschedule;
  const width =
    actionWidth * (secondaryAction ? 2 : 1) + (compact ? spacing.sm : 0);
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
    opacity: Math.min(1, -offset.value / actionWidth),
  }));
  const background = { backgroundColor: backgroundColor ?? colors.surface };
  const containerStyle = [
    styles.container,
    compact && background,
    { marginBottom: joined ? 0 : 4, ...groupCorners(isFirst, isLast) },
  ];
  const actionsLayout = [styles.actions, { width }, compact && styles.inset];
  const actions = (
    <>
      {secondaryAction && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${onEdit ? "Изменить" : "Перенести"}: ${label}`}
          disabled={gestureDisabled || !open}
          onPress={() => {
            settled.value = 0;
            offset.value = withTiming(0, { duration });
            setOpen(false);
            secondaryAction();
          }}
          style={actionStyle}
        >
          <View
            style={[styles.icon, { backgroundColor: colors.accentSurface }]}
          >
            <AppIcon
              name={onEdit ? "edit" : "calendar"}
              size={control.icon}
              color={colors.accentText}
            />
          </View>
          <TouchHint target={onEdit ? "editHabit" : "move"} />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Удалить: ${label}`}
        disabled={gestureDisabled || !open}
        onPress={onDelete}
        style={
          compact
            ? actionStyle
            : [styles.action, { backgroundColor: colors.deleteBackground }]
        }
      >
        {compact ? (
          <View
            style={[styles.icon, { backgroundColor: colors.dangerSurface }]}
          >
            <AppIcon name="trash" size={control.icon} color={colors.danger} />
          </View>
        ) : (
          <Ionicons
            name={actionIcon}
            size={23}
            color="#FFFFFF"
            accessible={false}
          />
        )}
        <TouchHint target="trash" />
      </Pressable>
    </>
  );

  // В справке позицию строки задаёт проигрыватель, включая паузу и статичные кадры.
  if (preview?.swipe !== undefined && isFirst) {
    const distance = width * preview.swipe;
    return (
      <View style={containerStyle} pointerEvents="none">
        <View
          style={[
            actionsLayout,
            { opacity: Math.min(1, distance / actionWidth) },
          ]}
        >
          {actions}
        </View>
        <View style={[background, { transform: [{ translateX: -distance }] }]}>
          {children}
          {preview.touch && (
            <View style={{ position: "absolute", left: "72%", top: "50%" }}>
              <GesturePointer />
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <GestureDetector gesture={gesture}>
      <View style={containerStyle}>
        <Animated.View
          style={[actionsLayout, actionsStyle]}
          pointerEvents={open && !gestureDisabled ? "auto" : "none"}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? "auto" : "no-hide-descendants"}
        >
          {actions}
        </Animated.View>
        <Animated.View style={[background, contentStyle]}>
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
  inset: { paddingHorizontal: spacing.xs },
  icon: {
    width: control.compact,
    height: control.compact,
    borderRadius: control.radius,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.65 },
  action: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});

function actionStyle({ pressed }: { pressed: boolean }) {
  return [styles.action, pressed && styles.pressed];
}
