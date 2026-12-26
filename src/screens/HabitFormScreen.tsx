import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";

import { RewardField } from "../coins/CoinField";
import { parseRewardOverride } from "../coins/rewardOverride";
import { BottomSheet } from "../components/BottomSheet";
import { usePickers } from "../components/PickerProvider";
import { WeekdayPicker } from "../components/WeekdayPicker";
import { ListDisclosure, IconButton, SwitchRow } from "../components/controls";
import { Button, ui } from "../components/ui";
import { useFormDirty } from "../components/useFormDirty";
import { HabitIdeas, IdeasButton } from "../habits/HabitIdeas";
import { useHabits } from "../habits/HabitsProvider";
import { unrestrictedStart, weekdays } from "../habits/model";
import { TouchHint } from "../help/TouchHint";
import type { RootStackParams } from "../navigation/types";
import {
  DictationStatus,
  DictationTitleInput,
} from "../speech/DictationControls";
import { useAutoDictation } from "../speech/useAutoDictation";
import { useDictation } from "../speech/useDictation";
import { DifficultyPicker } from "../tasks/DifficultyPicker";
import { addDays, formatDate, localDate } from "../tasks/dates";
import type { Difficulty } from "../tasks/model";
import { useTheme } from "../theme/ThemeProvider";

export function HabitFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "HabitForm">) {
  return <HabitForm navigation={navigation} route={route} />;
}

export function HabitForm({
  navigation,
  route,
  preview,
}: {
  navigation: { goBack: () => void };
  route: { params?: RootStackParams["HabitForm"] };
  preview?: {
    title: string;
    days?: number[];
    start?: string;
    repeatable?: boolean;
  };
}) {
  const { chooseDate } = usePickers();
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
  const [draftTitle, setTitle] = useState(habit?.title ?? "");
  const title = preview?.title ?? draftTitle;
  const dictation = useDictation((field, text) => {
    if (field === "title") setTitle(text);
  });
  const [startDate, setStartDate] = useState(
    habit?.schedules[0]?.effectiveFrom ?? localDate(),
  );
  const [days, setDays] = useState(
    habit?.schedules.at(-1)?.weekdays ?? weekdays.map((day) => day.value),
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(
    habit?.difficulty ?? "medium",
  );
  const [reward, setReward] = useState(habit?.rewardOverride?.toString() ?? "");
  const [repeatable, setRepeatable] = useState(habit?.repeatable ?? false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unavailable = id !== undefined && !habit;
  const formBusy = busy || loading || !!loadError || unavailable;
  const disabled = formBusy || dictation.active;
  const autoDictation =
    id === undefined && route.params?.startDictation === true;
  const allowIdeas = !preview && id === undefined && !autoDictation;
  const [ideasOpen, setIdeasOpen] = useState(false);
  useAutoDictation(autoDictation, !formBusy, dictation, title);
  const save = async () => {
    if (disabled) return;
    setError(null);
    try {
      const input = {
        startDate,
        repeatable,
        title,
        weekdays: days,
        difficulty,
        rewardOverride: parseRewardOverride(reward),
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
    startDate,
    days: [...days].sort(),
    difficulty,
    reward,
    repeatable,
  });
  if (ideasOpen) {
    return (
      <HabitIdeas
        onClose={() => setIdeasOpen(false)}
        onSelect={(idea) => {
          setTitle(idea.title);
          setDays([...idea.weekdays]);
          setDifficulty(idea.difficulty);
          setRepeatable(idea.repeatable ?? false);
          setError(null);
          setIdeasOpen(false);
        }}
      />
    );
  }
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
          Эту привычку больше нельзя изменить.
        </Text>
      ) : (
        <>
          <View>
            {allowIdeas && (
              <View style={[ui.row, { justifyContent: "space-between" }]}>
                <Text
                  style={[
                    ui.caption,
                    { color: colors.secondary, includeFontPadding: false },
                  ]}
                >
                  Название
                </Text>
                <IdeasButton
                  visible={!title.trim() && !disabled}
                  onPress={() => {
                    Keyboard.dismiss();
                    setIdeasOpen(true);
                  }}
                />
              </View>
            )}
            <DictationTitleInput
              dictation={dictation}
              entityName="привычки"
              accessibilityLabel="Название привычки"
              autoFocus={
                !preview && id === undefined && !autoDictation && !title
              }
              value={title}
              onChangeText={setTitle}
              disabled={formBusy}
              placeholder={
                allowIdeas ? "Например, читать" : "Название привычки"
              }
            />
          </View>
          <DictationStatus dictation={dictation} />
          <View style={{ gap: 4 }}>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Дни недели
            </Text>
            <WeekdayPicker
              days={preview?.days ?? days}
              setDays={setDays}
              disabled={disabled}
            />
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={() =>
                chooseDate(
                  startDate === unrestrictedStart ? localDate() : startDate,
                  setStartDate,
                  "Дата начала",
                )
              }
              style={[
                ui.row,
                { minHeight: 48, justifyContent: "space-between" },
              ]}
            >
              <TouchHint target="start" />
              <Text style={[ui.caption, { color: colors.secondary }]}>
                Дата начала
              </Text>
              <Text style={[ui.caption, { color: colors.accentText }]}>
                {preview?.start
                  ? formatDate(preview.start)
                  : startDate === unrestrictedStart
                    ? "Без ограничения"
                    : startDate === localDate()
                      ? "Сегодня"
                      : formatDate(startDate, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
              </Text>
            </Pressable>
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
              reward={reward}
              value={difficulty}
              disabled={disabled}
              onChange={setDifficulty}
            />
          </View>
          <View style={[ui.formGroup, { backgroundColor: colors.background }]}>
            <SwitchRow
              label="Многоразовая привычка"
              value={preview?.repeatable ?? repeatable}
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
