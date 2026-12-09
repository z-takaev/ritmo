import { useRef, useState } from "react";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Text, View } from "react-native";
import { Button, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { useTheme } from "../theme/ThemeProvider";
import { useOnboarding } from "./OnboardingProvider";

export function OnboardingOffer() {
  const { colors } = useTheme();
  const { state, finish } = useOnboarding();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const focused = useIsFocused();
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!focused || state.status !== "offer") return null;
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
    <View
      style={[
        ui.panel,
        { backgroundColor: colors.accentSurface, borderColor: colors.border },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[ui.sectionTitle, { color: colors.text }]}
      >
        Знакомство с Ritmo
      </Text>
      <Text style={[ui.caption, { color: colors.secondary }]}>
        Три коротких шага: дела, монеты и ваши награды.
      </Text>
      <View style={ui.row}>
        <Button
          label="Посмотреть"
          disabled={busy}
          onPress={() => navigation.navigate("Onboarding", { replay: true })}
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
