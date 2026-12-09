import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";

export function CalendarDayNumber({
  day,
  selected,
  compact = false,
  muted = false,
  dense = false,
}: {
  day: number;
  selected: boolean;
  compact?: boolean;
  muted?: boolean;
  dense?: boolean;
}) {
  const { colors } = useTheme();
  const size = dense ? 22 : compact ? 34 : 36;
  return (
    <View
      pointerEvents="none"
      style={[styles.container, { width: size, height: size }]}
    >
      <Svg
        width={size}
        height={size}
        style={StyleSheet.absoluteFill}
        accessible={false}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2}
          fill={
            selected
              ? compact
                ? colors.accentSurface
                : colors.accent
              : "transparent"
          }
        />
      </Svg>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.number,
          {
            width: size,
            height: size,
            lineHeight: size,
            fontSize: dense ? 12 : compact ? 14 : 18,
            fontWeight: dense
              ? selected
                ? "700"
                : "400"
              : compact
                ? selected
                  ? "700"
                  : "400"
                : "600",
            color: selected
              ? compact
                ? colors.accentText
                : colors.background
              : muted
                ? colors.secondary
                : colors.text,
          },
        ]}
      >
        {day}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", justifyContent: "center" },
  number: {
    padding: 0,
    includeFontPadding: false,
    textAlign: "center",
    textAlignVertical: "center",
  },
});
