import {
  runOnJS,
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  useSharedValue,
} from "react-native-reanimated";
import { trackShake, type ShakeState } from "./shake";

export function ShakeSensor({ onShake }: { onShake: () => void }) {
  const { sensor } = useAnimatedSensor(SensorType.ACCELEROMETER, {
    interval: 32,
    adjustToInterfaceOrientation: false,
  });
  const sequence = useSharedValue<ShakeState | null>(null);
  useAnimatedReaction(
    () => sensor.value,
    (sample, previous) => {
      // При подключении в датчике может остаться последнее значение прошлой сессии.
      if (!previous || sequence.value?.count === 3) return;
      const next = trackShake(sequence.value, sample, performance.now());
      if (next === sequence.value) return;
      sequence.value = next;
      if (next?.count === 3) runOnJS(onShake)();
    },
  );
  return null;
}
