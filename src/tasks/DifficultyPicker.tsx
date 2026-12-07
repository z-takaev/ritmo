import { StyleSheet, View } from "react-native";
import { FormChip } from "../components/FormChip";
import { DifficultyBadge } from "./DifficultyBadge";
import { difficultyLabels, type Difficulty } from "./model";

export function DifficultyPicker({
  value,
  onChange,
  disabled,
}: {
  value: Difficulty;
  onChange: (value: Difficulty) => void;
  disabled?: boolean;
}) {
  const options = (Object.keys(difficultyLabels) as Difficulty[]).map(
    (difficulty) => (
      <FormChip
        key={difficulty}
        accessibilityLabel={`Сложность: ${difficultyLabels[difficulty]}`}
        selected={difficulty === value}
        disabled={disabled}
        onPress={() => onChange(difficulty)}
      >
        <View importantForAccessibility="no-hide-descendants">
          <DifficultyBadge difficulty={difficulty} labelSize={13} />
        </View>
      </FormChip>
    ),
  );
  return <View style={[styles.options, styles.wrapping]}>{options}</View>;
}
const styles = StyleSheet.create({
  options: { flexDirection: "row", gap: 8 },
  wrapping: { flexWrap: "wrap" },
});
