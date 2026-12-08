import { useFormDirty } from "../components/useFormDirty";
import { FormChip } from "../components/FormChip";
import { useAutoDictation } from "../speech/useAutoDictation";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { IconButton, SwitchRow, TextField } from "../components/controls";
import { BottomSheet } from "../components/BottomSheet";
import { Button, ui } from "../components/ui";
import { useHabits } from "../habits/HabitsProvider";
import { weekdays } from "../habits/model";
import type { RootStackParams } from "../navigation/types";
import { addDays, localDate } from "../tasks/dates";
import { DifficultyPicker } from "../tasks/DifficultyPicker";
import type { Difficulty } from "../tasks/model";
import { useTheme } from "../theme/ThemeProvider";
import { useDictation } from "../speech/useDictation";
import {
  DictationStatus,
  DictationTitleInput,
} from "../speech/DictationControls";

export function HabitFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "HabitForm">) {
  const { colors } = useTheme();
  const {
    habits,
    busy,
    loading,
    error: loadError,
    create,
    update,
    remove,
  } = useHabits();
  const id = route.params?.habitId;
  const habit = habits.find((item) => item.id === id);
  const [title, setTitle] = useState(habit?.title ?? "");
  const dictation = useDictation((field, text) => {
    if (field === "title") setTitle(text);
  });
  const [days, setDays] = useState(
    habit?.schedules.at(-1)?.weekdays ?? weekdays.map((day) => day.value),
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(
    habit?.difficulty ?? "medium",
  );
  const [reward, setReward] = useState(
    habit?.rewardOverride === null || habit?.rewardOverride === undefined
      ? ""
      : String(habit.rewardOverride),
  );
  const [repeatable, setRepeatable] = useState(habit?.repeatable ?? false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unavailable = id !== undefined && !habit;
  const formBusy = busy || loading || !!loadError || unavailable;
  const disabled = formBusy || dictation.active;
  const autoDictation =
    id === undefined && route.params?.startDictation === true;
  useAutoDictation(autoDictation, !formBusy, dictation, title);
  const save = async () => {
    if (disabled) return;
    setError(null);
    try {
      if (reward.trim() && !/^\d+$/.test(reward.trim()))
        throw new Error("Награда должна быть целым неотрицательным числом.");
      const input = {
        repeatable,
        title,
        weekdays: days,
        difficulty,
        rewardOverride: reward.trim() ? Number(reward.trim()) : null,
      };
      if (id === undefined) await create(input);
      else await update(id, input, addDays(localDate(), 1));
      navigation.goBack();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Не удалось сохранить привычку.",
      );
    }
  };
  const dirty = useFormDirty({
    title,
    days: [...days].sort(),
    difficulty,
    reward,
    repeatable,
  });
  return (
    <BottomSheet
      dirty={dirty}
      title={id === undefined ? "Новая привычка" : "Изменить привычку"}
      onClose={() => navigation.goBack()}
      disabled={busy}
    >
      {unavailable ? (
        <Text style={[ui.body, { color: colors.danger }]}>
          Привычка недоступна для изменения.
        </Text>
      ) : (
        <>
          <DictationTitleInput
            dictation={dictation}
            entityName="привычки"
            accessibilityLabel="Название привычки"
            autoFocus={id === undefined && !autoDictation}
            value={title}
            onChangeText={setTitle}
            disabled={formBusy}
            placeholder="Что хочется делать регулярно?"
          />
          <DictationStatus dictation={dictation} />
          <SwitchRow
            label="Многоразовая привычка"
            value={repeatable}
            onValueChange={setRepeatable}
            disabled={disabled}
          />
          <Text style={[ui.caption, { color: colors.secondary }]}>
            Дни недели
          </Text>
          <View style={styles.days}>
            {weekdays.map((day) => (
              <FormChip
                key={day.value}
                accessibilityLabel={day.label}
                accessibilityRole="checkbox"
                selected={days.includes(day.value)}
                disabled={disabled}
                onPress={() =>
                  setDays((previous) =>
                    previous.includes(day.value)
                      ? previous.filter((value) => value !== day.value)
                      : [...previous, day.value],
                  )
                }
              >
                <Text
                  style={{
                    color: days.includes(day.value)
                      ? colors.accentText
                      : colors.secondary,
                    fontSize: 14,
                  }}
                >
                  {day.label}
                </Text>
              </FormChip>
            ))}
          </View>
          {habit && (
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Изменения расписания действуют с завтрашнего дня.
            </Text>
          )}
          <DifficultyPicker
            value={difficulty}
            disabled={disabled}
            onChange={setDifficulty}
          />
          <SwitchRow
            label="Дополнительно"
            value={expanded}
            disabled={disabled}
            onValueChange={setExpanded}
          />
          {expanded && (
            <View style={ui.stack}>
              <TextField
                label="Индивидуальная награда, монет"
                accessibilityLabel="Индивидуальная награда привычки"
                value={reward}
                onChangeText={setReward}
                keyboardType="number-pad"
                editable={!disabled}
                placeholder="По тарифу сложности"
              />
            </View>
          )}
          {(error || loadError) && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {error || loadError}
            </Text>
          )}
          <View style={ui.row}>
            <Button
              label={
                busy
                  ? "Сохраняем…"
                  : id === undefined
                    ? "Добавить привычку"
                    : "Сохранить"
              }
              tone="primary"
              size="form"
              disabled={disabled || !title.trim() || !days.length}
              onPress={() => void save()}
            />
            {habit && (
              <IconButton
                icon="trash"
                label="Удалить привычку"
                tone="danger"
                disabled={disabled}
                onPress={() => {
                  void remove(habit.id)
                    .then(() => navigation.goBack())
                    .catch(() => setError("Не удалось удалить привычку."));
                }}
              />
            )}
          </View>
        </>
      )}
    </BottomSheet>
  );
}
const styles = StyleSheet.create({
  days: { flexDirection: "row", flexWrap: "wrap", columnGap: 8, rowGap: 0 },
});
