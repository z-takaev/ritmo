import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useState } from "react";
import { AppIcon } from "../components/AppIcon";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import type { DictationField } from "./model";
import type { useDictation } from "./useDictation";

type Dictation = ReturnType<typeof useDictation>;

export function DictationTitleInput({
  dictation,
  value,
  onChangeText,
  accessibilityLabel,
  placeholder,
  autoFocus,
  disabled,
  onSubmitEditing,
  entityName = "задачи",
}: {
  dictation: Dictation;
  value: string;
  onChangeText: (value: string) => void;
  accessibilityLabel: string;
  placeholder: string;
  autoFocus?: boolean;
  disabled: boolean;
  onSubmitEditing?: () => void;
  entityName?: "задачи" | "привычки";
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const highlighted =
    focused || (dictation.active && dictation.field === "title");
  return (
    <View
      style={[
        styles.titleRow,
        {
          backgroundColor: colors.background,
          borderColor: highlighted ? colors.accentText : colors.border,
        },
      ]}
    >
      <TextInput
        autoFocus={autoFocus}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!disabled && !dictation.active}
        autoCapitalize="sentences"
        placeholder={placeholder}
        placeholderTextColor={colors.secondary}
        selectionColor={colors.accentText}
        underlineColorAndroid="transparent"
        returnKeyType="done"
        onSubmitEditing={onSubmitEditing}
        style={[styles.titleInput, { color: colors.text }]}
      />
      <DictationButton
        dictation={dictation}
        field="title"
        value={value}
        disabled={disabled}
        entityName={entityName}
      />
    </View>
  );
}

export function DictationButton({
  dictation,
  field,
  value,
  disabled,
  entityName = "задачи",
}: {
  dictation: Dictation;
  field: DictationField;
  value: string;
  disabled: boolean;
  entityName?: "задачи" | "привычки";
}) {
  const { colors } = useTheme();
  const recording =
    dictation.field === field && dictation.phase === "recording";
  const waiting = dictation.field === field && dictation.active && !recording;
  const unavailable =
    disabled ||
    dictation.phase === "downloading" ||
    (dictation.active && !recording);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        recording
          ? "Остановить диктовку"
          : `Диктовать ${field === "title" ? "название" : "описание"} ${entityName}`
      }
      accessibilityState={{ disabled: unavailable, selected: recording }}
      disabled={unavailable}
      onPress={() => void dictation.toggle(field, value)}
      style={({ pressed }) => [
        styles.microphone,
        {
          opacity: unavailable ? 0.45 : pressed ? 0.65 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.microphoneSurface,
          {
            backgroundColor: recording
              ? colors.dangerSurface
              : colors.accentSurface,
          },
        ]}
      >
        {waiting ? (
          <ActivityIndicator size="small" color={colors.accentText} />
        ) : (
          <AppIcon
            name={recording ? "stop" : "microphone"}
            size={20}
            color={recording ? colors.danger : colors.accentText}
          />
        )}
      </View>
    </Pressable>
  );
}

export function DictationStatus({ dictation }: { dictation: Dictation }) {
  const { colors } = useTheme();
  const { phase } = dictation;
  const downloading = phase === "downloading";
  const status =
    phase === "starting"
      ? "Подготавливаем распознавание…"
      : phase === "permission"
        ? "Ожидаем разрешение микрофона…"
        : phase === "checking"
          ? "Проверяем модель…"
          : phase === "recording"
            ? "Говорите… До 2 минут"
            : phase === "finishing"
              ? "Уточняем текст…"
              : dictation.message;
  return (
    <>
      {(phase === "offer" || downloading) && (
        <View style={[styles.download, { borderColor: colors.border }]}>
          <Text style={[ui.caption, { color: colors.text }]}>
            {downloading
              ? `Скачиваем модель: ${Math.floor(dictation.progress * 100)}%`
              : `Для диктовки скачайте модель русского языка — ${Math.ceil(dictation.downloadBytes / 1024 / 1024)} МиБ. Затем она работает без интернета.`}
          </Text>
          {downloading && (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Загрузка модели распознавания"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.floor(dictation.progress * 100),
              }}
              style={[styles.track, { backgroundColor: colors.border }]}
            >
              <View
                style={{
                  width: `${dictation.progress * 100}%`,
                  height: 3,
                  backgroundColor: colors.accentText,
                }}
              />
            </View>
          )}
          <View style={ui.row}>
            {!downloading && (
              <Button
                label="Скачать"
                tone="primary"
                onPress={() => void dictation.download()}
              />
            )}
            <Button
              label={downloading ? "Отменить загрузку" : "Позже"}
              onPress={() => void dictation.cancel()}
            />
          </View>
        </View>
      )}
      {!!status && (
        <View style={styles.statusRow}>
          {phase === "recording" && (
            <View
              accessible={false}
              style={[styles.recordingDot, { backgroundColor: colors.danger }]}
            />
          )}
          <Text
            accessibilityLiveRegion="polite"
            accessibilityLabel={
              phase === "recording"
                ? "Идёт запись. Нажмите кнопку остановки, чтобы завершить диктовку. До двух минут."
                : undefined
            }
            style={[styles.statusText, { color: colors.secondary }]}
          >
            {status}
          </Text>
        </View>
      )}
      {!!dictation.error && (
        <View>
          <Text
            accessibilityRole="alert"
            style={[ui.caption, { color: colors.danger }]}
          >
            {dictation.error}
          </Text>
          {dictation.settingsRequired && (
            <Button
              label="Настройки приложения"
              onPress={dictation.openSettings}
            />
          )}
          {dictation.error.includes("повреждена") && (
            <Button
              label="Скачать модель заново"
              onPress={dictation.offerDownload}
            />
          )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 12,
  },
  titleInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 0,
    fontSize: 18,
    lineHeight: 24,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  microphone: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  microphoneSurface: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  statusText: { flex: 1, fontSize: 13, lineHeight: 19 },
  recordingDot: { width: 6, height: 6, borderRadius: 3 },
  download: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  track: { height: 3, borderRadius: 2, overflow: "hidden" },
});
