import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { useTheme } from "../theme/ThemeProvider";
import { difficultyLabels, type Difficulty } from "./model";

const strokes: Record<Difficulty, string> = {
  low: "M6.5 12l3-8",
  medium: "M4.5 12l3-8 M8.5 12l3-8",
  high: "M2.5 12l3-8 M6.5 12l3-8 M10.5 12l3-8",
};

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
        viewBox={showLabel ? "0 0 16 16" : "1.5 0 13 16"}
        accessible={false}
      >
        <Path
          d={strokes[difficulty]}
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
        />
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
