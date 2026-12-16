import { hideStartupSplash } from "./startup";
import {
  Component,
  type ErrorInfo,
  type PropsWithChildren,
  useEffect,
} from "react";
import { RitmoMark } from "./RitmoMark";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../theme/ThemeProvider";
import { radius, spacing } from "../theme/tokens";

export function StartupScreen({
  failed = false,
  onRetry,
}: {
  failed?: boolean;
  onRetry?: () => void;
}) {
  const { colors } = useTheme();
  useEffect(() => {
    if (failed) hideStartupSplash();
  }, [failed]);
  if (!failed)
    return (
      <View style={[styles.logoScreen, { backgroundColor: colors.background }]}>
        <RitmoMark size={96} />
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text, letterSpacing: -0.8 }]}
        >
          Ritmo
        </Text>
      </View>
    );
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={styles.content}>
        <RitmoMark size={56} />
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          Не удалось открыть Ritmo
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.description, { color: colors.secondary }]}
        >
          Повторите попытку. Если ошибка сохранится, проверьте свободное место и
          версию приложения. Данные не сбрасываются.
        </Text>
        {failed && onRetry && (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.accentSurface,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.buttonText, { color: colors.accentText }]}>
              Повторить
            </Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

export class AppBoundary extends Component<
  PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Ошибка запуска Ritmo", error, info.componentStack);
  }
  render() {
    return this.state.failed ? (
      <StartupScreen failed onRetry={() => this.setState({ failed: false })} />
    ) : (
      this.props.children
    );
  }
}

const styles = StyleSheet.create({
  logoScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },

  screen: { flex: 1, justifyContent: "center", padding: spacing.xl },
  content: { alignItems: "center", gap: spacing.lg },
  title: { textAlign: "center", fontSize: 24, fontWeight: "700" },
  description: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    maxWidth: 400,
  },
  button: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
  },
  buttonText: { fontSize: 16, fontWeight: "600" },
});
