import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { useTheme } from "../theme/ThemeProvider";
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
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.options}
    >
      {(Object.keys(difficultyLabels) as Difficulty[]).map((difficulty) => (
        <Pressable
          key={difficulty}
          accessibilityRole="button"
          accessibilityLabel={`Сложность: ${difficultyLabels[difficulty]}`}
          accessibilityState={{ selected: difficulty === value, disabled }}
          disabled={disabled}
          onPress={() => onChange(difficulty)}
          style={({ pressed }) => [
            styles.option,
            {
              minWidth: Math.max(80, Math.ceil(74 * fontScale)),
              borderColor: value === difficulty ? colors.border : "transparent",
              backgroundColor: colors.background,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <View importantForAccessibility="no-hide-descendants">
            <DifficultyBadge difficulty={difficulty} />
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  options: { flexGrow: 1, gap: 4 },
  option: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
  },
});
