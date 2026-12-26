import { TouchHint } from "../help/TouchHint";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { BottomSheet } from "../components/BottomSheet";
import { AppIcon, type AppIconName } from "../components/AppIcon";
import { ui } from "../components/ui";
import { useSettings } from "../settings/SettingsProvider";
import type { AddMode } from "../settings/repository";
import type { RootStackParams } from "../navigation/types";
import { useTheme } from "../theme/ThemeProvider";

const modes: {
  value: AddMode;
  title: string;
  description: string;
  icon: AppIconName;
}[] = [
  {
    value: "standard",
    title: "Текстовый",
    description: "Название с клавиатуры.",
    icon: "text",
  },
  {
    value: "voice",
    title: "Голосовой",
    description: "Диктовка при открытии.",
    icon: "microphone",
  },
];

export function AddModeScreen({
  navigation,
}: NativeStackScreenProps<RootStackParams, "AddMode">) {
  return <AddModePanel navigation={navigation} />;
}
export function AddModePanel({
  navigation,
}: {
  navigation: { goBack: () => void };
}) {
  const { addMode, saveAddMode } = useSettings();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const select = async (mode: AddMode) => {
    if (busy) return;
    setBusy(true);
    try {
      await saveAddMode(mode);
      navigation.goBack();
    } catch {
      setError("Не удалось сохранить режим. Повторите попытку.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet
      title="Режим добавления"
      icon="add"
      onClose={() => navigation.goBack()}
      disabled={busy}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Режим добавления"
        style={styles.options}
      >
        {modes.map((mode) => {
          const selected = mode.value === addMode;
          return (
            <Pressable
              key={mode.value}
              accessibilityRole="radio"
              accessibilityLabel={`${mode.title}. ${mode.description}`}
              accessibilityState={{ checked: selected, disabled: busy }}
              disabled={busy}
              onPress={() => void select(mode.value)}
              style={({ pressed }) => [
                styles.option,
                {
                  backgroundColor: selected
                    ? colors.accentSurface
                    : colors.surface,
                  borderColor: selected ? colors.accentText : colors.border,
                  opacity: busy ? 0.5 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.icon,
                  {
                    backgroundColor: selected
                      ? colors.surface
                      : colors.accentSurface,
                  },
                ]}
              >
                <AppIcon name={mode.icon} size={28} color={colors.accentText} />
              </View>
              <View style={styles.details}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {mode.title}
                </Text>
                <Text style={[styles.description, { color: colors.secondary }]}>
                  {mode.description}
                </Text>
              </View>
              <View
                style={[
                  styles.selection,
                  {
                    borderColor: selected ? colors.accentText : colors.border,
                    backgroundColor: selected
                      ? colors.accentText
                      : "transparent",
                  },
                ]}
              >
                {selected && (
                  <AppIcon name="check" size={12} color={colors.background} />
                )}
              </View>
              <TouchHint target={mode.value} />
            </Pressable>
          );
        })}
      </View>
      {error && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {error}
        </Text>
      )}
    </BottomSheet>
  );
}
const styles = StyleSheet.create({
  options: { gap: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    gap: 12,
    borderWidth: 1,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  details: { flex: 1, gap: 2 },
  title: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "600",
    textAlign: "left",
  },
  description: { fontSize: 13, lineHeight: 18, textAlign: "left" },
  selection: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
