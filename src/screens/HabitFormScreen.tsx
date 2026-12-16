import { RewardField } from "../coins/CoinField";
import { useFormDirty } from "../components/useFormDirty";

import { useAutoDictation } from "../speech/useAutoDictation";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ListDisclosure, IconButton, SwitchRow } from "../components/controls";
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
      icon="habits"
      footer={
        !unavailable && (
          <View style={ui.formActions}>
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
        )
      }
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
            placeholder="Название привычки"
          />
          <DictationStatus dictation={dictation} />
          <View style={{ gap: 4 }}>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Дни недели
            </Text>
            <View style={styles.days}>
              {weekdays.map((day) => {
                const checked = days.includes(day.value);
                return (
                  <Pressable
                    key={day.value}
                    accessibilityLabel={day.label}
                    accessibilityRole="checkbox"
                    aria-checked={checked}
                    accessibilityState={{ checked, disabled }}
                    disabled={disabled}
                    style={({ pressed }) => [
                      styles.day,
                      {
                        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
                      },
                    ]}
                    onPress={() =>
                      setDays((previous) =>
                        checked
                          ? previous.filter((value) => value !== day.value)
                          : [...previous, day.value],
                      )
                    }
                  >
                    <View
                      style={[
                        styles.circle,
                        {
                          backgroundColor: checked
                            ? colors.accentText
                            : colors.background,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        maxFontSizeMultiplier={1.35}
                        style={{
                          fontWeight: "600",
                          fontSize: 14,
                          color: checked ? colors.surface : colors.secondary,
                        }}
                      >
                        {day.label}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {habit && (
              <Text style={[ui.caption, { color: colors.secondary }]}>
                Изменения расписания действуют с завтрашнего дня.
              </Text>
            )}
          </View>
          <View style={{ gap: 4 }}>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Сложность
            </Text>
            <DifficultyPicker
              value={difficulty}
              disabled={disabled}
              onChange={setDifficulty}
            />
          </View>
          <View style={[ui.formGroup, { backgroundColor: colors.background }]}>
            <SwitchRow
              label="Многоразовая привычка"
              value={repeatable}
              onValueChange={setRepeatable}
              disabled={disabled}
            />
          </View>
          <ListDisclosure
            inForm
            label="Дополнительно"
            expanded={expanded}
            disabled={disabled}
            onPress={() => setExpanded(!expanded)}
          />
          {expanded && (
            <RewardField
              difficulty={difficulty}
              accessibilityLabel="Индивидуальная награда привычки"
              value={reward}
              onChangeText={setReward}
              editable={!disabled}
            />
          )}
          {(error || loadError) && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {error || loadError}
            </Text>
          )}
        </>
      )}
    </BottomSheet>
  );
}
const styles = StyleSheet.create({
  days: { flexDirection: "row", marginHorizontal: -4 },
  day: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  circle: {
    width: 36,
    maxWidth: "94%",
    minHeight: 36,
    paddingVertical: 4,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
});
