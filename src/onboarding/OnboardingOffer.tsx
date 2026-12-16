import { useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Text, View } from "react-native";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { useTour } from "./TourProvider";
import { useOnboarding } from "./OnboardingProvider";

export function OnboardingOffer() {
  const { colors } = useTheme();
  const { state, finish } = useOnboarding();
  const { start, step } = useTour();
  const focused = useIsFocused();
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!focused || state.status !== "offer" || step !== null) return null;
  const dismiss = async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(false);
    try {
      await finish();
    } catch {
      setError(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return (
    <View style={[ui.panel, { backgroundColor: colors.surface, gap: 8 }]}>
      <Text
        accessibilityRole="header"
        style={[ui.sectionTitle, { color: colors.text }]}
      >
        Знакомство с Ritmo
      </Text>
      <Text style={[ui.caption, { color: colors.secondary }]}>
        Короткий тур покажет, где добавлять дела, получать монеты и выбирать
        награды.
      </Text>
      <View style={ui.row}>
        <Button
          tone="primary"
          label="Посмотреть"
          disabled={busy}
          onPress={start}
        />
        <Button
          label="Не сейчас"
          tone="plain"
          disabled={busy}
          onPress={() => void dismiss()}
        />
      </View>
      {error && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          Не удалось скрыть предложение. Попробуйте ещё раз.
        </Text>
      )}
    </View>
  );
}
