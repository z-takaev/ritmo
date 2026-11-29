import { Text, View } from "react-native";
import { ui } from "../components/ui";
import { formatDate } from "../tasks/dates";
import { useTheme } from "../theme/ThemeProvider";

export function ActivityChart({
  days,
  today,
}: {
  days: { date: string; tasks: number; habits: number }[];
  today: string;
}) {
  const { colors } = useTheme();
  const maximum = Math.max(1, ...days.map((day) => day.tasks + day.habits));
  const weekly = days.length === 7;
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          height: 104,
          gap: weekly ? 8 : 3,
        }}
      >
        {days.map((day) => (
          <View
            key={day.date}
            accessible
            accessibilityLabel={`${formatDate(day.date)}: ${day.date > today ? "будущий день" : `задачи: ${day.tasks}, привычки: ${day.habits}`}`}
            style={{
              flex: 1,
              minWidth: 0,
              height: "100%",
              justifyContent: "flex-end",
              gap: 2,
            }}
          >
            <View
              style={{
                height: Math.max(2, ((day.tasks + day.habits) / maximum) * 96),
                backgroundColor:
                  day.date > today ? colors.border : colors.accent,
                borderRadius: 3,
                opacity: day.tasks + day.habits ? 1 : 0.25,
              }}
            />
          </View>
        ))}
      </View>
      <View
        accessible={false}
        style={{ flexDirection: "row", justifyContent: "space-between" }}
      >
        {weekly ? (
          days.map((day) => (
            <Text
              key={day.date}
              style={[
                ui.caption,
                { flex: 1, textAlign: "center", color: colors.secondary },
              ]}
            >
              {formatDate(day.date, { weekday: "short" })}
            </Text>
          ))
        ) : (
          <>
            <Text style={[ui.caption, { color: colors.secondary }]}>1</Text>
            <Text style={[ui.caption, { color: colors.secondary }]}>15</Text>
            <Text style={[ui.caption, { color: colors.secondary }]}>
              {Number(days.at(-1)?.date.slice(-2))}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
