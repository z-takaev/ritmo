import { chooseDate } from "../components/WeekCalendar";
import { formatDate, localDate } from "../tasks/dates";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { Switch, Text, TextInput, View } from "react-native";
import { BottomSheet } from "../components/BottomSheet";
import { Button, ui } from "../components/ui";
import { useGoals } from "../goals/GoalsProvider";
import {
  type GoalInput,
  type GoalType,
  goalTypeLabels,
  creatableGoalTypes,
} from "../goals/model";
import type { RootStackParams } from "../navigation/types";
import { useTheme } from "../theme/ThemeProvider";

export function GoalFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "GoalForm">) {
  const {
    goals,
    create,
    update,
    remove,
    busy,
    loading,
    error: loadError,
  } = useGoals();
  const id = route.params?.goalId;
  const goal = goals.find((item) => item.id === id);
  const { colors } = useTheme();
  const [type, setType] = useState<GoalType>(goal?.type ?? "reward");
  const [title, setTitle] = useState(goal?.title ?? "");
  const [condition, setCondition] = useState(goal?.condition ?? "");
  const [reward, setReward] = useState(goal?.reward ?? "");
  const [target, setTarget] = useState(String(goal?.target ?? 1));
  const [progress, setProgress] = useState(String(goal?.progress ?? 0));
  const [price, setPrice] = useState(String(goal?.price || ""));
  const [deadline, setDeadline] = useState<string | null>(
    goal?.deadline ?? null,
  );
  const [repeatable, setRepeatable] = useState(!!goal?.repeatable);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const disabled =
    busy || saving || loading || !!loadError || (id !== undefined && !goal);
  const readOnly = !!goal?.purchasedAt && !goal?.repeatable;
  const number = (text: string) =>
    /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN;
  const perform = async (operation: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);
    setError(null);
    try {
      await operation();
      navigation.goBack();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Не удалось сохранить цель.",
      );
    } finally {
      locked.current = false;
      setSaving(false);
    }
  };
  const save = () => {
    const input: GoalInput = {
      type,
      deadline,
      repeatable: type === "wish" && repeatable,
      title,
      condition,
      reward,
      target: type === "wish" ? 1 : number(target),
      progress: type === "wish" ? 0 : number(progress),
      price: type === "wish" ? number(price) : 0,
    };
    void perform(() => (id === undefined ? create(input) : update(id, input)));
  };
  const field = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    numeric = false,
  ) => (
    <View style={{ gap: 4 }}>
      <Text style={[ui.caption, { color: colors.secondary }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        editable={!disabled && !readOnly}
        keyboardType={numeric ? "number-pad" : "default"}
        style={[ui.input, { color: colors.text, borderColor: colors.border }]}
      />
    </View>
  );
  return (
    <BottomSheet
      title={id === undefined ? "Новая цель" : "Цель"}
      disabled={saving || busy}
      onClose={() => navigation.goBack()}
    >
      {id === undefined && (
        <View style={ui.row}>
          {creatableGoalTypes.map((value) => (
            <Button
              key={value}
              label={goalTypeLabels[value]}
              selected={type === value}
              disabled={disabled}
              onPress={() => setType(value)}
            />
          ))}
        </View>
      )}
      {id !== undefined && (
        <Text style={[ui.caption, { color: colors.secondary }]}>
          {goalTypeLabels[type]}
        </Text>
      )}
      {field("Название", title, setTitle)}
      {type !== "wish" && (
        <>
          {field(
            "Условие достижения или единица прогресса",
            condition,
            setCondition,
          )}
          <Text style={[ui.caption, { color: colors.secondary }]}>
            Для цели с одной отметкой оставьте целевое значение 1. Достижение
            подтверждаете вы.
          </Text>
          {field("Целевое значение", target, setTarget, true)}
          {field("Текущий прогресс", progress, setProgress, true)}
        </>
      )}
      {type === "reward" && field("Награда за достижение", reward, setReward)}
      {type === "wish" && field("Цена в монетах", price, setPrice, true)}
      {type === "wish" && (
        <View style={ui.row}>
          <Text style={[ui.body, { color: colors.text, flex: 1 }]}>
            Многоразовая награда
          </Text>
          <Switch
            accessibilityLabel="Многоразовая награда"
            value={repeatable}
            disabled={disabled || readOnly}
            onValueChange={setRepeatable}
            trackColor={{ true: colors.accent }}
          />
        </View>
      )}
      {!readOnly && (
        <View style={{ gap: 4 }}>
          <View style={ui.row}>
            <Button
              label={
                deadline ? `Срок: ${formatDate(deadline)}` : "Указать срок"
              }
              disabled={disabled}
              onPress={() => chooseDate(deadline ?? localDate(), setDeadline)}
              tone="secondary"
            />
            {deadline && (
              <Button
                label="×"
                accessibilityLabel="Убрать срок цели"
                disabled={disabled}
                onPress={() => setDeadline(null)}
                tone="plain"
              />
            )}
          </View>
          {deadline && (
            <Text style={[ui.caption, { color: colors.secondary }]}>
              После указанного дня цель будет удалена. История монет сохранится.
            </Text>
          )}
        </View>
      )}
      {readOnly && (
        <Text style={[ui.caption, { color: colors.secondary }]}>
          Награда куплена. Запись о покупке сохранена в истории монет.
        </Text>
      )}
      {(error || loadError || (id !== undefined && !goal)) && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {error ?? loadError ?? "Цель недоступна."}
        </Text>
      )}
      {!readOnly && (
        <Button
          label="Сохранить"
          tone="primary"
          disabled={disabled}
          onPress={save}
        />
      )}
      {goal && (
        <Button
          label="Удалить цель"
          tone="danger"
          disabled={disabled}
          onPress={() => void perform(() => remove(goal.id))}
        />
      )}
    </BottomSheet>
  );
}
