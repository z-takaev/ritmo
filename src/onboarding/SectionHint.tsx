import { useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { IconButton } from "../components/controls";
import { ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { sectionHints, type HintSection } from "./model";
import { useOnboarding } from "./OnboardingProvider";

export function SectionHint({
  section,
  style,
}: {
  section: HintSection;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { state, dismissHint } = useOnboarding();
  const focused = useIsFocused();
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!focused || state.dismissedHints.includes(section)) return null;
  const hint = sectionHints[section];
  const dismiss = async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(false);
    try {
      await dismissHint(section);
    } catch {
      setError(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return (
    <View
      style={[styles.hint, { backgroundColor: colors.accentSurface }, style]}
    >
      <View style={styles.copy}>
        <Text
          accessibilityRole="header"
          style={[ui.sectionTitle, { color: colors.text }]}
        >
          {hint.title}
        </Text>
        <Text style={[ui.caption, { color: colors.secondary }]}>
          {hint.description}
        </Text>
        {error && (
          <Text
            accessibilityRole="alert"
            style={[ui.caption, { color: colors.danger }]}
          >
            Не удалось скрыть подсказку. Повторите нажатие.
          </Text>
        )}
      </View>
      <IconButton
        icon="close"
        label="Закрыть подсказку"
        tone="plain"
        disabled={busy}
        onPress={() => void dismiss()}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  hint: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  copy: { flex: 1, gap: 8, paddingTop: 8 },
});
