import { TouchHint } from "../help/TouchHint";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import {
  Alert,
  Animated,
  AppState,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { useReducedNavigationMotion } from "../navigation/motion";
import { AppIcon } from "./AppIcon";

export type Feedback = {
  key: string;
  message: string;
  earned?: number;
} & (
  | { actionLabel: string; action: () => Promise<void> }
  | { actionLabel?: never; action?: never }
);
type Notice = Feedback & { id: number };
type FeedbackContext = {
  show: (notice: Feedback) => void;
  dismiss: (key: string) => void;
};
const Context = createContext<FeedbackContext | null>(null);

export function FeedbackProvider({ children }: PropsWithChildren) {
  const [queue, setQueue] = useState<Notice[]>([]);
  const sequence = useRef(0);
  const show = useCallback((notice: Feedback) => {
    const id = ++sequence.current;
    setQueue((previous) => [
      ...previous.filter((item) => item.key !== notice.key),
      { ...notice, id },
    ]);
  }, []);
  const dismiss = useCallback(
    (key: string) =>
      setQueue((previous) => previous.filter((item) => item.key !== key)),
    [],
  );
  const current = queue[0];
  const remove = useCallback(
    (id: number) =>
      setQueue((previous) => previous.filter((item) => item.id !== id)),
    [],
  );
  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);
  return (
    <Context.Provider value={value}>
      {children}
      {current && (
        <FeedbackNotice
          key={current.id}
          notice={current}
          onClose={() => remove(current.id)}
        />
      )}
    </Context.Provider>
  );
}

export function FeedbackNotice({
  notice,
  onClose,
}: {
  notice: Notice;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const remaining = useRef(new Animated.Value(1)).current;
  const deadline = useRef(Date.now() + 5000).current;
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const failedRef = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const reducedMotion = useReducedNavigationMotion();
  const offset = useRef(new Animated.Value(0)).current;
  const noticeWidth = useRef(320);
  const closing = useRef(false);
  const dismiss = useCallback(
    (direction: -1 | 0 | 1 = 0) => {
      if (locked.current || closing.current) return;
      closing.current = true;
      if (direction === 0 || reducedMotion) {
        closeRef.current();
        return;
      }
      Animated.timing(offset, {
        toValue: direction * (noticeWidth.current + 32),
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) closeRef.current();
      });
    },
    [offset, reducedMotion],
  );
  const resetPosition = useCallback(() => {
    if (reducedMotion) offset.setValue(0);
    else
      Animated.spring(offset, {
        toValue: 0,
        speed: 24,
        bounciness: 0,
        useNativeDriver: true,
      }).start();
  }, [offset, reducedMotion]);
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          !locked.current &&
          !closing.current &&
          Math.abs(gesture.dx) > 12 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderGrant: () => offset.stopAnimation(),
        onPanResponderMove: (_event, gesture) => offset.setValue(gesture.dx),
        onPanResponderRelease: (_event, gesture) => {
          if (
            Math.abs(gesture.dx) >= noticeWidth.current * 0.25 ||
            (Math.abs(gesture.dx) > 20 &&
              Math.abs(gesture.vx) > 0.6 &&
              gesture.dx * gesture.vx > 0)
          ) {
            dismiss(gesture.dx < 0 ? -1 : 1);
          } else resetPosition();
        },
        onPanResponderTerminate: resetPosition,
      }),
    [dismiss, offset, resetPosition],
  );
  useEffect(() => () => offset.stopAnimation(), [offset]);
  useEffect(() => {
    const animation = Animated.timing(remaining, {
      toValue: 0,
      duration: 5000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animation.start();
    const timer = setTimeout(() => {
      if (!locked.current && !failedRef.current) closeRef.current();
    }, 5000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (
        state === "active" &&
        Date.now() >= deadline &&
        !locked.current &&
        !failedRef.current
      )
        closeRef.current();
    });
    return () => {
      clearTimeout(timer);
      animation.stop();
      subscription.remove();
    };
  }, [remaining, deadline]);
  const undo = async () => {
    if (locked.current || closing.current) return;
    if (!failed && Date.now() >= deadline) {
      onClose();
      return;
    }
    locked.current = true;
    setBusy(true);
    try {
      await notice.action?.();
      onClose();
    } catch (error) {
      failedRef.current = true;
      setFailed(true);
      Alert.alert(
        "Не удалось отменить действие",
        error instanceof Error ? error.message : "Повторите попытку.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <View
      pointerEvents="box-none"
      style={[styles.position, { bottom: insets.bottom + 92 }]}
    >
      <Animated.View
        {...swipe.panHandlers}
        onLayout={(event) => {
          noticeWidth.current = event.nativeEvent.layout.width;
        }}
        style={[
          styles.notice,
          { backgroundColor: colors.surface, borderColor: colors.border },
          {
            transform: [{ translateX: offset }],
            opacity: offset.interpolate({
              inputRange: [-320, 0, 320],
              outputRange: [0, 1, 0],
              extrapolate: "clamp",
            }),
          },
        ]}
      >
        <View style={styles.row}>
          <View
            accessible
            accessibilityLabel={
              notice.earned
                ? `${notice.message}. Получено монет: ${notice.earned}`
                : notice.message
            }
            accessibilityLiveRegion="polite"
            style={{ flex: 1, paddingVertical: 8, gap: 2 }}
          >
            <Text style={[styles.message, { color: colors.text }]}>
              {notice.message}
            </Text>
            {!!notice.earned && (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                <Text
                  style={{
                    color: colors.coin,
                    fontWeight: "700",
                    flexShrink: 1,
                  }}
                >
                  +{notice.earned.toLocaleString("ru-RU")}
                </Text>
                <AppIcon name="coins" size={15} color={colors.coin} />
              </View>
            )}
          </View>
          {notice.action && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${failed ? "Повторить отмену" : notice.actionLabel}. ${notice.message}`}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => void undo()}
              style={styles.action}
            >
              <Text
                style={{
                  color: colors.accentText,
                  fontSize: 14,
                  fontWeight: "600",
                }}
              >
                {busy ? "Отменяем…" : failed ? "Повторить" : notice.actionLabel}
              </Text>
              <TouchHint target="undo" />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Закрыть уведомление"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => dismiss()}
            style={[
              styles.action,
              { alignItems: "center", opacity: busy ? 0.5 : 1 },
            ]}
          >
            <AppIcon name="close" size={20} color={colors.secondary} />
          </Pressable>
        </View>
        <View style={{ height: 3, backgroundColor: colors.accentSurface }}>
          <Animated.View
            style={{
              height: 3,
              backgroundColor: colors.accent,
              width: remaining.interpolate({
                inputRange: [0, 1],
                outputRange: ["0%", "100%"],
              }),
            }}
          />
        </View>
      </Animated.View>
    </View>
  );
}
export function useFeedback() {
  const value = useContext(Context);
  if (!value) throw new Error("Уведомления недоступны.");
  return value;
}
const styles = StyleSheet.create({
  position: { position: "absolute", left: 16, right: 16, zIndex: 100 },
  notice: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
    elevation: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 56,
  },
  message: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  action: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
});
