import { TouchHint } from "../help/TouchHint";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { AppIcon } from "../components/AppIcon";
import { useTheme } from "../theme/ThemeProvider";
import { typography } from "../theme/tokens";
import {
  effectiveMatrixQuadrant,
  matrixQuadrants,
  type MatrixGroup,
} from "./model";

export function MatrixOptions({
  value,
  onChange,
  disabled = false,
}: {
  value: MatrixGroup;
  onChange: (value: MatrixGroup) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Квадрант матрицы"
      style={styles.grid}
    >
      {matrixQuadrants.map((item) => {
        const selected = effectiveMatrixQuadrant(value) === item.value;
        const color = colors[item.color];
        return (
          <Pressable
            key={item.value}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={`${item.label}. ${item.description}`}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(item.value)}
            style={({ pressed }) => [
              styles.tile,
              {
                flexBasis: fontScale > 1.15 ? "100%" : "47%",
                backgroundColor: selected ? color + "12" : colors.background,
                borderColor: selected ? color : "transparent",
                opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={styles.heading}>
              <Text style={[typography.chip, { color, fontWeight: "700" }]}>
                {item.numeral}
              </Text>
              {selected && <AppIcon name="check" size={17} color={color} />}
            </View>
            <Text style={[typography.control, { color: colors.text }]}>
              {item.label}
            </Text>
            {item.value === "plan" && <TouchHint target="selectPlan" />}
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: {
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
    borderWidth: 1,
    borderRadius: 12,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
