import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { BottomSheet } from "./BottomSheet";
import { IconButton } from "./controls";
import type { BlurTarget } from "./PanelBackdrop";
import {
  defaultReminderTime,
  stepTimePart,
  twoDigits,
  validTimePart,
} from "./time";
import { Button, ui } from "./ui";

function TimeField({
  value,
  limit,
  onChange,
}: {
  value: string;
  limit: 24 | 60;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const label = limit === 24 ? "Часы" : "Минуты";
  const valid = validTimePart(value, limit);
  return (
    <View style={styles.column}>
      <Text style={[ui.caption, { color: colors.secondary }]}>{label}</Text>
      <IconButton
        tone="plain"
        icon="collapse"
        label={limit === 24 ? "Добавить час" : "Добавить минуту"}
        onPress={() => onChange(stepTimePart(value, limit, 1))}
      />
      <TextInput
        accessibilityLabel={label}
        inputMode="numeric"
        selectTextOnFocus
        maxLength={2}
        maxFontSizeMultiplier={1.3}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, ""))}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          if (valid && value.length === 1) onChange(twoDigits(Number(value)));
        }}
        style={[
          styles.number,
          {
            backgroundColor: colors.background,
            color: colors.text,
            borderColor: !valid
              ? colors.danger
              : focused
                ? colors.accentText
                : colors.background,
          },
        ]}
      />
      <IconButton
        tone="plain"
        icon="expand"
        label={limit === 24 ? "Убавить час" : "Убавить минуту"}
        onPress={() => onChange(stepTimePart(value, limit, -1))}
      />
    </View>
  );
}

export function TimePicker({
  value,
  onSelect,
  onClose,
  blurTarget,
  previewTime,
}: {
  value: string | null;
  onSelect: (time: string | null) => void;
  onClose: () => void;
  blurTarget?: BlurTarget;
  previewTime?: string;
}) {
  const { colors } = useTheme();
  const [initial] = useState(() =>
    (value ?? defaultReminderTime(new Date())).split(":"),
  );
  const [draftHours, setHours] = useState(initial[0]);
  const [draftMinutes, setMinutes] = useState(initial[1]);
  const [hours, minutes] = previewTime
    ? previewTime.split(":")
    : [draftHours, draftMinutes];
  const valid = validTimePart(hours, 24) && validTimePart(minutes, 60);
  return (
    <BottomSheet
      title="Время напоминания"
      icon="clock"
      blurTarget={blurTarget}
      onClose={onClose}
      footer={
        <View style={styles.actions}>
          {value && (
            <Button
              tone="plain"
              label="Отключить"
              accessibilityLabel="Отключить напоминание"
              onPress={() => onSelect(null)}
            />
          )}
          <Button
            tone="primary"
            label="Готово"
            touchHint={previewTime ? "confirmTime" : undefined}
            size="form"
            disabled={!valid}
            onPress={() =>
              onSelect(
                twoDigits(Number(hours)) + ":" + twoDigits(Number(minutes)),
              )
            }
          />
        </View>
      }
    >
      <View style={styles.fields}>
        <TimeField value={hours} onChange={setHours} limit={24} />
        <Text style={[styles.separator, { color: colors.secondary }]}>:</Text>
        <TimeField value={minutes} onChange={setMinutes} limit={60} />
      </View>
      {!valid && (
        <Text
          accessibilityLiveRegion="polite"
          style={[ui.caption, { color: colors.danger, textAlign: "center" }]}
        >
          Часы от 0 до 23, минуты от 0 до 59
        </Text>
      )}
      <View style={styles.actions}>
        {["00", "15", "30", "45"].map((minute) => (
          <Button
            key={minute}
            touchHint={minute === "30" ? "halfHour" : undefined}
            label={":" + minute}
            accessibilityLabel={Number(minute) + " минут"}
            selected={minutes !== "" && Number(minutes) === Number(minute)}
            onPress={() => setMinutes(minute)}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fields: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  column: { flex: 1, maxWidth: 112, alignItems: "center" },
  number: {
    width: "100%",
    paddingVertical: 10,
    paddingHorizontal: 0,
    borderRadius: 16,
    borderWidth: 1,
    fontSize: 36,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  separator: { fontSize: 30, fontWeight: "600", marginTop: 20 },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
});
