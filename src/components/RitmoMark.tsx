import { Image } from "react-native";

export function RitmoMark({ size }: { size: number }) {
  return (
    <Image
      accessible={false}
      importantForAccessibility="no"
      source={require("../../assets/ritmo-icon.png")}
      style={{ width: size, height: size, borderRadius: size * 0.28 }}
    />
  );
}
