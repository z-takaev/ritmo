import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { PanelBackdrop } from "../components/PanelBackdrop";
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
  const { addMode, saveAddMode } = useSettings();
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.3;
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
    <View style={styles.overlay}>
      <PanelBackdrop
        accessibilityLabel="Закрыть выбор режима"
        onClose={busy ? undefined : () => navigation.goBack()}
      />
      <SafeAreaView style={styles.safeArea} pointerEvents="box-none">
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          pointerEvents="box-none"
          bounces={false}
        >
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={busy ? undefined : () => navigation.goBack()}
          />
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={() => {
              if (!busy) navigation.goBack();
            }}
            style={[styles.choices, stacked && styles.stackedChoices]}
          >
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Режим добавления"
              style={[styles.options, stacked && styles.stackedOptions]}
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
                      stacked && styles.stackedOption,
                      {
                        backgroundColor: selected
                          ? colors.accentSurface
                          : colors.surface,
                        borderColor: selected
                          ? colors.accentText
                          : colors.border,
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
                      <AppIcon
                        name={mode.icon}
                        size={28}
                        color={colors.accentText}
                      />
                    </View>
                    <View style={styles.details}>
                      <Text style={[styles.title, { color: colors.text }]}>
                        {mode.title}
                      </Text>
                      <Text
                        style={[
                          styles.description,
                          { color: colors.secondary },
                        ]}
                      >
                        {mode.description}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.selection,
                        {
                          borderColor: selected
                            ? colors.accentText
                            : colors.border,
                          backgroundColor: selected
                            ? colors.accentText
                            : "transparent",
                        },
                      ]}
                    >
                      {selected && (
                        <AppIcon
                          name="check"
                          size={12}
                          color={colors.background}
                        />
                      )}
                    </View>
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
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  safeArea: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  choices: { width: "100%", maxWidth: 372, gap: 12 },
  stackedChoices: { maxWidth: 260 },
  options: { flexDirection: "row", gap: 12 },
  stackedOptions: { flexDirection: "column" },
  option: {
    flex: 1,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderRadius: 20,
  },
  stackedOption: {
    flex: 0,
    aspectRatio: undefined,
    minHeight: 220,
    padding: 20,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  details: { alignSelf: "stretch", alignItems: "center", gap: 4 },
  title: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "600",
    textAlign: "center",
  },
  description: { fontSize: 12, lineHeight: 17, textAlign: "center" },
  selection: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
