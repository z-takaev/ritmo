import { TouchHint } from "../help/TouchHint";
import { CoinField } from "../coins/CoinField";
import { useFormDirty } from "../components/useFormDirty";
import { DatePicker } from "../components/DatePicker";
import { Segments } from "../components/Segments";
import { FormChip } from "../components/FormChip";
import { AppIcon } from "../components/AppIcon";
import { formatDate } from "../tasks/dates";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { BottomSheet } from "../components/BottomSheet";
import { IconButton, SwitchRow, TextField } from "../components/controls";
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
  return <GoalForm navigation={navigation} route={route} />;
}

export function GoalForm({
  navigation,
  route,
  preview,
}: {
  navigation: { goBack: () => void };
  route: { params?: RootStackParams["GoalForm"] };
  preview?: {
    title: string;
    type: GoalType;
    price: string;
    reward: string;
    repeatable?: boolean;
  };
}) {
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
  const [draftType, setType] = useState<GoalType>(
    goal?.type ?? creatableGoalTypes[0],
  );
  const type = preview?.type ?? draftType;
  const [draftName, setName] = useState(
    goal?.type === "reward" ? goal.reward : (goal?.title ?? ""),
  );
  const [draftAction, setAction] = useState(
    goal?.type === "reward" ? goal.title : "",
  );
  const rewardName = preview
    ? type === "wish" ? preview.title : preview.reward
    : draftName;
  const action = preview?.title ?? draftAction;
  const [draftPrice, setPrice] = useState(String(goal?.price || ""));
  const price = preview?.price ?? draftPrice;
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
        error instanceof Error ? error.message : "Не удалось сохранить награду.",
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
      title: type === "wish" ? rewardName : action,
      condition: goal?.condition ?? "",
      reward: type === "wish" ? "" : rewardName,
      target: type === "wish" ? 1 : (goal?.target ?? 1),
      progress: type === "wish" ? 0 : (goal?.progress ?? 0),
      price: type === "wish" ? number(price) : 0,
    };
    void perform(() => (id === undefined ? create(input) : update(id, input)));
  };
  const dirty = useFormDirty({
    type,
    rewardName,
    action,
    price,
    deadline,
    repeatable,
  });
  return (
    <BottomSheet
      icon="gift"
      footer={
        <View style={ui.formActions}>
          <Button
            label={
              saving
                ? "Сохраняем…"
                : id === undefined
                  ? "Добавить награду"
                  : "Сохранить"
            }
            tone="primary"
            size="form"
            disabled={
              disabled || !rewardName.trim() || (type === "reward" && !action.trim())
            }
            onPress={save}
          />
          {goal && (
            <IconButton
              icon="trash"
              label="Удалить награду"
              tone="danger"
              disabled={disabled}
              onPress={() => void perform(() => remove(goal.id))}
            />
          )}
        </View>
      }
      dirty={dirty}
      title={id === undefined ? "Новая награда" : "Награда"}
      disabled={saving || busy}
      onClose={() => navigation.goBack()}
    >
      <TextField
        accessibilityLabel="Название награды"
        placeholder="Название награды"
        value={rewardName}
        onChangeText={setName}
        editable={!disabled}
      />
      {id === undefined && (
        <Segments<GoalType>
          label="Тип награды"
          options={creatableGoalTypes.map((value) => ({
            value,
            label: goalTypeLabels[value],
            content: (
              <>
                <AppIcon
                  name={value === "reward" ? "trophy" : "coins"}
                  size={17}
                  color={value === type ? colors.accentText : colors.secondary}
                />
                <Text
                  style={{
                    flexShrink: 1,
                    fontSize: 13,
                    fontWeight: "500",
                    color:
                      value === type ? colors.accentText : colors.secondary,
                  }}
                >
                  {goalTypeLabels[value]}
                </Text>
                <TouchHint target={value === "reward" ? "achievement" : "wish"} />
              </>
            ),
          }))}
          value={type}
          onChange={setType}
          disabled={disabled}
        />
      )}
      {id !== undefined && (
        <Text style={[ui.caption, { color: colors.secondary }]}>
          {goalTypeLabels[type]}
        </Text>
      )}

      <View style={{ gap: 12 }}>
        {type === "reward" && (
          <TextField
            label="Что нужно сделать"
            value={action}
            onChangeText={setAction}
            editable={!disabled}
          />
        )}
        {type === "wish" && (
          <View style={[ui.row, { justifyContent: "space-between" }]}>
            <Text style={[ui.body, { color: colors.text }]}>
              Цена в монетах
            </Text>
            <CoinField
              accessibilityLabel="Цена в монетах"
              value={price}
              onChangeText={setPrice}
              editable={!disabled}
              placeholder="0"
            />
          </View>
        )}
        {type === "wish" && (
          <SwitchRow
            label="Многоразовая награда"
            value={preview?.repeatable ?? repeatable}
            disabled={disabled || !!goal?.purchasedAt}
            onValueChange={setRepeatable}
          />
        )}
      </View>
      <View style={{ gap: 4 }}>
        <View style={ui.row}>
          <FormChip
            paddingHorizontal={12}
            accessibilityLabel={
              deadline
                ? `Срок действия награды: ${formatDate(deadline)}. Изменить`
                : "Указать срок действия награды"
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
                flexShrink: 1,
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
            После указанного дня награда будет удалена. История монет сохранится.
          </Text>
        )}
      </View>
      {(error || loadError || (id !== undefined && !goal)) && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {error ?? loadError ?? "Награда недоступна."}
        </Text>
      )}
    </BottomSheet>
  );
}
