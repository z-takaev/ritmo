type Acceleration = { x: number; y: number; z: number };
export type ShakeState = Acceleration & { time: number; count: number };

// На Android Reanimated передаёт линейное ускорение в м/с² без гравитации.
// Три сильных импульса с двумя сменами направления отличают тряску от толчка.
export function trackShake(
  previous: ShakeState | null,
  { x, y, z }: Acceleration,
  time: number,
): ShakeState | null {
  "worklet";
  const magnitude = Math.hypot(x, y, z);
  if (magnitude < 10 || !Number.isFinite(magnitude)) return previous;
  let count = 1;
  if (previous && time - previous.time <= 350) {
    const projection = x * previous.x + y * previous.y + z * previous.z;
    if (time - previous.time < 60 || projection > -0.5 * magnitude)
      return previous;
    count = previous.count + 1;
  }
  return { x: x / magnitude, y: y / magnitude, z: z / magnitude, time, count };
}
