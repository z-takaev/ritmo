import { TouchHint } from "../help/TouchHint";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { weekdays } from "../habits/model";
import { useTheme } from "../theme/ThemeProvider";

export function WeekdayPicker({
  days,
  setDays,
  disabled,
}: {
  days: number[];
  setDays: (days: number[]) => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.days}>
      {weekdays.map((day) => {
        const checked = days.includes(day.value);
        return (
          <Pressable
            key={day.value}
            accessibilityLabel={day.label}
            accessibilityRole="checkbox"
            aria-checked={checked}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            style={({ pressed }) => [
              styles.day,
              {
                opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
              },
            ]}
            onPress={() =>
              setDays(
                checked
                  ? days.filter((value) => value !== day.value)
                  : [...days, day.value],
              )
            }
          >
            <View
              style={[
                styles.circle,
                {
                  backgroundColor: checked
                    ? colors.accentText
                    : colors.background,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.35}
                style={{
                  fontWeight: "600",
                  fontSize: 14,
                  color: checked ? colors.surface : colors.secondary,
                }}
              >
                {day.label}
              </Text>
            </View>
            {(day.value === 1 ||
              day.value === 5 ||
              day.value === 0 ||
              day.value === 6) && <TouchHint target={`day${day.value}`} />}
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  days: { flexDirection: "row", marginHorizontal: -4 },
  day: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  circle: {
    width: 36,
    maxWidth: "94%",
    minHeight: 36,
    paddingVertical: 4,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
});
