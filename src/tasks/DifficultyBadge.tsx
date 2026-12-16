import { StyleSheet, Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { useTheme } from "../theme/ThemeProvider";
import { difficultyLabels, type Difficulty } from "./model";

const levels: Record<Difficulty, number> = { low: 1, medium: 2, high: 3 };

export function DifficultyBadge({
  difficulty,
  showLabel = true,
  labelSize = 12,
}: {
  difficulty: Difficulty;
  showLabel?: boolean;
  labelSize?: number;
}) {
  const { colors } = useTheme();
  const color = {
    low: colors.accentText,
    medium: colors.difficultyMedium,
    high: colors.difficultyHigh,
  }[difficulty];
  return (
    <View
      accessible
      accessibilityLabel={`Уровень сложности: ${difficultyLabels[difficulty]}`}
      style={[styles.badge, { minHeight: labelSize + 6 }]}
    >
      <Svg
        width={showLabel ? labelSize + 4 : 13}
        height={labelSize + 4}
        viewBox={showLabel ? "0 0 16 16" : "1 0 13 16"}
        accessible={false}
      >
        {[0, 1, 2].map((index) => (
          <Rect
            key={index}
            x={index * 5 + 1}
            y={(showLabel ? 10 : 9) - index * 4}
            width={3}
            height={(showLabel ? 4 : 5) + index * 4}
            rx={1}
            fill={index < levels[difficulty] ? color : colors.border}
          />
        ))}
      </Svg>
      {showLabel && (
        <Text
          style={[
            styles.label,
            { color, fontSize: labelSize, lineHeight: labelSize + 6 },
          ]}
        >
          {difficultyLabels[difficulty]}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", gap: 5 },
  label: { flexShrink: 1, fontWeight: "500", includeFontPadding: false },
});
