import { usePullToRefresh } from "./usePullToRefresh";
import { useRef, type ComponentRef, type PropsWithChildren } from "react";
import { useTourScroll } from "../onboarding/TourTarget";
import type { TourSection } from "../onboarding/steps";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../theme/ThemeProvider";
import { control, radius, spacing, typography } from "../theme/tokens";

type ButtonProps = {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  onLongPress?: () => void;
  onPressOut?: () => void;
  delayLongPress?: number;
  disabled?: boolean;
  selected?: boolean;
  tone?: "primary" | "secondary" | "danger" | "plain" | "goal";
  size?: "compact" | "form";
  accessibilityRole?: "button" | "radio";
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  accessibilityLabel,
  onPress,
  onLongPress,
  onPressOut,
  delayLongPress = 500,
  disabled,
  selected,
  tone = "secondary",
  size = "compact",
  accessibilityRole = "button",
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const backgroundColor =
    tone === "goal"
      ? colors.goalActionBackground
      : tone === "primary"
        ? colors.accentText
        : tone === "danger"
          ? colors.dangerSurface
          : tone === "plain"
            ? "transparent"
            : selected
              ? colors.accentSurface
              : "transparent";
  const color =
    tone === "goal"
      ? colors.goalActionText
      : tone === "primary"
        ? colors.background
        : tone === "danger"
          ? colors.danger
          : disabled
            ? colors.secondary
            : colors.accentText;
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{
        disabled,
        selected,
        ...(accessibilityRole === "radio" ? { checked: selected } : {}),
      }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      delayLongPress={delayLongPress}
      style={({ pressed }) => [
        ui.buttonTouch,
        { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
        size === "form" && { flexGrow: 1 },
      ]}
    >
      <View
        style={[
          ui.button,
          size === "form" && { minHeight: control.touch },
          tone === "plain" && { paddingHorizontal: spacing.sm },
          {
            backgroundColor,
            borderColor: tone === "secondary" ? colors.border : "transparent",
          },
          selected && { borderColor: colors.accentText },
          style,
        ]}
      >
        <Text style={[ui.buttonLabel, { color }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

export function Screen({
  children,
  bottom = false,
  top = true,
}: PropsWithChildren<{ bottom?: boolean; top?: boolean }>) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={
        bottom
          ? ["left", "right", "bottom"]
          : top
            ? ["top", "left", "right"]
            : ["left", "right"]
      }
      style={[ui.screen, { backgroundColor: colors.background }]}
    >
      {children}
    </SafeAreaView>
  );
}

export function Content({
  children,
  contentStyle,
  onRefresh,
  scrollEnabled = true,
  tourSection,
}: PropsWithChildren<{
  scrollEnabled?: boolean;
  tourSection?: TourSection;
  contentStyle?: StyleProp<ViewStyle>;
  onRefresh?: () => Promise<void>;
}>) {
  const refreshControl = usePullToRefresh(onRefresh);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useTourScroll(tourSection, () =>
    scrollRef.current?.scrollTo({ y: 0, animated: false }),
  );
  return (
    <ScrollView
      ref={scrollRef}
      scrollEnabled={scrollEnabled}
      refreshControl={refreshControl}
      alwaysBounceVertical
      showsVerticalScrollIndicator={false}
      style={ui.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[ui.content, contentStyle]}
    >
      {children}
    </ScrollView>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        ui.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[ui.sectionTitle, { color: colors.text }]}
      >
        {title}
      </Text>
      <Text style={[ui.body, { color: colors.secondary }]}>{description}</Text>
    </View>
  );
}

export function LoadState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string | null;
  retry: () => void;
}) {
  const { colors } = useTheme();
  if (loading)
    return (
      <ActivityIndicator
        accessibilityLabel="Загрузка данных"
        color={colors.accent}
      />
    );
  if (!error) return null;
  return (
    <View style={ui.stack}>
      <Text
        accessibilityRole="alert"
        style={[ui.body, { color: colors.danger }]}
      >
        {error}
      </Text>
      <Button label="Повторить загрузку" onPress={retry} />
    </View>
  );
}

export const ui = StyleSheet.create({
  screen: { flex: 1, minWidth: 0 },
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
    flexGrow: 1,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  stack: { gap: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  iconActions: { flexDirection: "row", alignItems: "center", gap: 0 },
  title: typography.title,
  sectionTitle: typography.section,
  body: typography.body,
  caption: typography.caption,
  panel: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.md,
  },
  list: { borderRadius: radius.md, overflow: "hidden" },
  buttonTouch: {
    minHeight: 48,
    minWidth: 48,
    flexShrink: 1,
    justifyContent: "center",
  },
  button: {
    borderWidth: 1,
    borderColor: "transparent",
    minHeight: control.button,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonLabel: {
    ...typography.control,
    textAlign: "center",
    includeFontPadding: false,
  },
  input: {
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    ...typography.field,
    textAlignVertical: "center",
  },
});
