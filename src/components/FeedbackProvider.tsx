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
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";

export type Feedback = {
  key: string;
  message: string;
  actionLabel: string;
  action: () => Promise<void>;
};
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

function FeedbackNotice({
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
    if (locked.current) return;
    if (!failed && Date.now() >= deadline) {
      onClose();
      return;
    }
    locked.current = true;
    setBusy(true);
    try {
      await notice.action();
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
      <View
        style={[
          styles.notice,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.row}>
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.message, { color: colors.text }]}
          >
            {notice.message}
          </Text>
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
          </Pressable>
          {failed && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Закрыть уведомление"
              onPress={onClose}
              style={styles.action}
            >
              <Text style={{ color: colors.secondary }}>×</Text>
            </Pressable>
          )}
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
      </View>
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
    flex: 1,
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 12,
  },
  action: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
});
