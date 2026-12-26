import { Image, View } from "react-native";
import { SantaHat } from "../newYear/Decorations";
import { useNewYear } from "../newYear/NewYear";

export function RitmoMark({
  size,
  onLoadEnd,
}: {
  size: number;
  onLoadEnd?: () => void;
}) {
  const festive = useNewYear();
  const mark = (
    <Image
      accessible={false}
      importantForAccessibility="no"
      fadeDuration={0}
      onLoadEnd={onLoadEnd}
      source={require("../../assets/ritmo-icon.png")}
      style={{ width: size, height: size }}
    />
  );
  return festive ? (
    <View>
      {mark}
      <SantaHat size={size} />
    </View>
  ) : (
    mark
  );
}
