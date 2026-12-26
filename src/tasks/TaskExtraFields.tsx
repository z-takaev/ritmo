import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { RewardField } from "../coins/CoinField";
import { ListDisclosure } from "../components/controls";
import { ui } from "../components/ui";
import { DictationButton } from "../speech/DictationControls";
import type { useDictation } from "../speech/useDictation";
import { useTheme } from "../theme/ThemeProvider";
import { TaskChecklist } from "./TaskChecklist";
import type { TaskFormFields } from "./taskForm";

type ExtraFields = Pick<TaskFormFields, "description" | "checklist" | "reward">;

type Props = ExtraFields & {
  difficulty: TaskFormFields["difficulty"];
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  formBusy: boolean;
  dictation: ReturnType<typeof useDictation>;
  onChange: (changes: Partial<ExtraFields>) => void;
};

export function TaskExtraFields({
  description,
  checklist,
  difficulty,
  reward,
  expanded,
  onExpand,
  formBusy,
  dictation,
  onChange,
}: Props) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const disabled = formBusy || dictation.active;

  return (
    <>
      <ListDisclosure
        inForm
        label="Дополнительно"
        expanded={expanded}
        disabled={formBusy}
        onPress={() => {
          const next = !expanded;
          if (!next && dictation.field === "description" && dictation.active)
            void dictation.cancel();
          onExpand(next);
        }}
      />
      {expanded && (
        <View style={ui.stack}>
          <View
            style={[
              styles.detailBlock,
              {
                backgroundColor: colors.background,
                borderColor:
                  descriptionFocused ||
                  (dictation.active && dictation.field === "description")
                    ? colors.accentText
                    : colors.border,
              },
            ]}
          >
            <View style={styles.descriptionHeading}>
              <Text
                accessibilityRole="header"
                style={[styles.blockTitle, { color: colors.text, flex: 1 }]}
              >
                Краткое описание
              </Text>
              <DictationButton
                dictation={dictation}
                field="description"
                value={description}
                disabled={formBusy}
              />
            </View>
            <TextInput
              accessibilityLabel="Краткое описание задачи"
              value={description}
              onChangeText={(description) => onChange({ description })}
              onFocus={() => setDescriptionFocused(true)}
              onBlur={() => setDescriptionFocused(false)}
              editable={!disabled}
              multiline
              numberOfLines={3}
              placeholder="Добавьте детали задачи"
              placeholderTextColor={colors.secondary}
              selectionColor={colors.accentText}
              underlineColorAndroid="transparent"
              style={[
                styles.descriptionInput,
                { color: colors.text, height: 66 * fontScale },
              ]}
            />
          </View>
          <TaskChecklist
            items={checklist}
            onChange={(checklist) => onChange({ checklist })}
            disabled={disabled}
          />
          <RewardField
            difficulty={difficulty}
            accessibilityLabel="Индивидуальная награда задачи"
            value={reward}
            onChangeText={(reward) => onChange({ reward })}
            editable={!disabled}
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  descriptionHeading: { flexDirection: "row", alignItems: "center" },
  detailBlock: { padding: 12, borderWidth: 1, borderRadius: 12, gap: 8 },
  blockTitle: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  descriptionInput: {
    fontSize: 15,
    lineHeight: 22,
    padding: 0,
    textAlignVertical: "top",
    includeFontPadding: false,
  },
});
