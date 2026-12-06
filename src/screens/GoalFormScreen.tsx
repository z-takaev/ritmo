import { DatePicker } from "../components/DatePicker";
import { FormChip } from "../components/FormChip";
import { AppIcon } from "../components/AppIcon";
import { formatDate } from "../tasks/dates";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { Keyboard, Switch, Text, TextInput, View } from "react-native";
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
  const [price, setPrice] = useState(String(goal?.price || ""));
  const [deadline, setDeadline] = useState<string | null>(
    goal?.deadline ?? null,
  );
  const [showDeadline, setShowDeadline] = useState(false);
  const [repeatable, setRepeatable] = useState(!!goal?.repeatable);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const disabled =
    busy || saving || loading || !!loadError || (id !== undefined && !goal);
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
      target: type === "wish" ? 1 : (goal?.target ?? 1),
      progress: type === "wish" ? 0 : (goal?.progress ?? 0),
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
        editable={!disabled}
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
      {type !== "wish" && field("Условие достижения", condition, setCondition)}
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
            disabled={disabled || !!goal?.purchasedAt}
            onValueChange={setRepeatable}
            trackColor={{ true: colors.accent }}
          />
        </View>
      )}
      <View style={{ gap: 4 }}>
        <View style={ui.row}>
          <FormChip
            accessibilityLabel={
              deadline
                ? `Срок цели: ${formatDate(deadline)}. Изменить`
                : "Указать срок цели"
            }
            expanded={showDeadline}
            disabled={disabled}
            onPress={() => {
              Keyboard.dismiss();
              setShowDeadline(!showDeadline);
            }}
          >
            <AppIcon name="today" size={17} color={colors.accentText} />
            <Text
              style={{
                color: colors.text,
                fontSize: 13,
                lineHeight: 19,
                fontWeight: "500",
                includeFontPadding: false,
              }}
            >
              {deadline ? `Срок: ${formatDate(deadline)}` : "Указать срок"}
            </Text>
          </FormChip>
        </View>
        {showDeadline && (
          <DatePicker
            value={deadline}
            disabled={disabled}
            clearLabel="Без срока"
            onSelect={(value) => {
              setDeadline(value);
              setShowDeadline(false);
            }}
          />
        )}
        {deadline && (
          <Text style={[ui.caption, { color: colors.secondary }]}>
            После указанного дня цель будет удалена. История монет сохранится.
          </Text>
        )}
      </View>
      {(error || loadError || (id !== undefined && !goal)) && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {error ?? loadError ?? "Цель недоступна."}
        </Text>
      )}
      <Button
        label="Сохранить"
        tone="primary"
        disabled={disabled}
        onPress={save}
      />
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
