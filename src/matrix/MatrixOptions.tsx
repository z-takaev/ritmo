import { View } from "react-native";
import { Button, ui } from "../components/ui";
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
  return (
    <View style={ui.stack}>
      {matrixQuadrants.map((item) => (
        <Button
          key={item.value}
          label={`${item.label}\n${item.description}`}
          selected={effectiveMatrixQuadrant(value) === item.value}
          disabled={disabled}
          accessibilityRole="radio"
          onPress={() => onChange(item.value)}
        />
      ))}
    </View>
  );
}
