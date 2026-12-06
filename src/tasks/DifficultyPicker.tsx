import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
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
  const { fontScale } = useWindowDimensions();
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
  if (fontScale <= 1.2)
    return <View style={[styles.options, styles.wrapping]}>{options}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.options}
    >
      {options}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  options: { flexDirection: "row", gap: 8 },
  wrapping: { flexWrap: "wrap" },
});
