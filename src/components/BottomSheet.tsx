import {
  useEffect,
  type ComponentRef,
  useMemo,
  useRef,
  type PropsWithChildren,
} from "react";
import {
  Alert,
  Animated,
  PanResponder,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../theme/ThemeProvider";
import { AppIcon, type AppIconName } from "./AppIcon";
import { PanelBackdrop, type BlurTarget } from "./PanelBackdrop";

const AnimatedSafeAreaView = Animated.createAnimatedComponent(SafeAreaView);

export function BottomSheet({
  blurTarget,
  title,
  icon,
  scrollable = true,
  footer,
  onClose,
  disabled,
  previewScroll,
  dirty = false,
  children,
}: PropsWithChildren<{
  blurTarget?: BlurTarget;
  title: string;
  icon?: AppIconName;
  scrollable?: boolean;
  footer?: React.ReactNode;
  onClose: () => void;
  disabled?: boolean;
  dirty?: boolean;
  previewScroll?: number;
}>) {
  const { colors } = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (previewScroll === undefined) return;
    const frame = requestAnimationFrame(() =>
      scroll.current?.scrollTo({ y: previewScroll, animated: false }),
    );
    return () => cancelAnimationFrame(frame);
  }, [previewScroll]);
  const translation = useRef(new Animated.Value(0)).current;
  const state = useRef({ onClose, disabled, dirty });
  state.current = { onClose, disabled, dirty };
  const close = () => {
    const current = state.current;
    if (current.disabled) return;
    if (!current.dirty) {
      current.onClose();
      return;
    }
    Alert.alert(
      "Закрыть без сохранения?",
      "Внесённые изменения будут потеряны.",
      [
        { text: "Продолжить редактирование", style: "cancel" },
        { text: "Закрыть", style: "destructive", onPress: current.onClose },
      ],
    );
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  const swipe = useMemo(() => {
    const reset = () => translation.setValue(0);
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        !state.current.disabled &&
        gesture.dy > 8 &&
        gesture.dy > Math.abs(gesture.dx) * 1.5,
      onPanResponderMove: (_, gesture) =>
        translation.setValue(Math.max(0, gesture.dy)),
      onPanResponderRelease: (_, gesture) => {
        reset();
        if (gesture.dy > 64 || (gesture.dy > 24 && gesture.vy > 0.6))
          closeRef.current();
      },
      onPanResponderTerminate: reset,
      onPanResponderTerminationRequest: () => false,
    });
  }, [translation]);

  const content = (
    <>
      <View style={styles.heading}>
        {icon && (
          <View
            style={[styles.symbol, { backgroundColor: colors.accentSurface }]}
          >
            <AppIcon name={icon} color={colors.accentText} size={21} />
          </View>
        )}
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Закрыть форму"
          disabled={disabled}
          onPress={close}
          style={styles.iconButton}
        >
          <AppIcon name="close" color={colors.secondary} size={22} />
        </Pressable>
      </View>
      {children}
    </>
  );
  return (
    <KeyboardAvoidingView
      style={styles.overlay}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <PanelBackdrop
        target={blurTarget}
        onClose={disabled ? undefined : close}
      />
      <AnimatedSafeAreaView
        edges={["bottom", "left", "right"]}
        accessibilityViewIsModal
        style={[
          styles.sheet,
          !scrollable && { height: "85%" },
          { transform: [{ translateY: translation }] },
          { backgroundColor: colors.surface },
        ]}
      >
        <View
          {...swipe.panHandlers}
          style={styles.handleTouch}
          accessibilityLabel="Потяните вниз, чтобы закрыть форму"
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
        </View>
        {scrollable ? (
          <ScrollView
            ref={scroll}
            style={styles.scroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {content}
          </ScrollView>
        ) : (
          <View style={[styles.content, { flex: 1 }]}>{content}</View>
        )}
        {footer && (
          <View style={[styles.footer, { borderColor: colors.border }]}>
            {footer}
          </View>
        )}
      </AnimatedSafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "85%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  handleTouch: { height: 24, alignItems: "center", justifyContent: "center" },
  handle: {
    width: 32,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
  },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  symbol: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { gap: 10, flexDirection: "row", alignItems: "center" },
  title: { flex: 1, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
});
