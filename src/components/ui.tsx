import { usePullToRefresh } from "./usePullToRefresh";
import type { PropsWithChildren } from "react";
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
import { radius, spacing } from "../theme/tokens";

type ButtonProps = {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  onLongPress?: () => void;
  onPressOut?: () => void;
  delayLongPress?: number;
  disabled?: boolean;
  selected?: boolean;
  tone?: "primary" | "secondary" | "danger" | "plain";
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
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const backgroundColor =
    tone === "primary"
      ? colors.accentText
      : tone === "danger"
        ? colors.dangerSurface
        : tone === "plain"
          ? "transparent"
          : selected
            ? colors.accentSurface
            : "transparent";
  const color =
    tone === "primary"
      ? colors.background
      : tone === "danger"
        ? colors.danger
        : disabled
          ? colors.secondary
          : colors.accentText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      delayLongPress={delayLongPress}
      style={({ pressed }) => [
        ui.buttonTouch,
        { opacity: disabled && tone === "primary" ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      <View
        style={[
          ui.button,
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
}: PropsWithChildren<{
  contentStyle?: StyleProp<ViewStyle>;
  onRefresh?: () => Promise<void>;
}>) {
  const refreshControl = usePullToRefresh(onRefresh);
  return (
    <ScrollView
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
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  sectionTitle: { fontSize: 18, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 24 },
  caption: { fontSize: 14, lineHeight: 21 },
  panel: {
    padding: spacing.lg,
    borderRadius: radius.lg,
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
    minHeight: 34,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    textAlign: "center",
    includeFontPadding: false,
  },
  input: {
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
    textAlignVertical: "center",
  },
});
