import { createContext, useContext } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
export type TouchTarget =
  | "calendarDay"
  | "calendarToday"
  | "todayShortcut"
  | "tomorrowShortcut"
  | "wish"
  | "streak"
  | "reminder"
  | "repeat"
  | "weekly"
  | "day1"
  | "day5"
  | "upcomingTasks"
  | "allTasks"
  | "day6"
  | "day0"
  | "dates"
  | "date15"
  | "date22"
  | "more"
  | "newItem"
  | "checkItem"
  | "swipe"
  | "move"
  | "drag"
  | "trash"
  | "undo"
  | "voice"
  | "standard"
  | "stopDictation"
  | "halfHour"
  | "confirmTime"
  | "menu"
  | "settings"
  | "coinSettings"
  | "start"
  | "multiple"
  | "plus"
  | "minus"
  | "openHabit"
  | "editHabit"
  | "openProject"
  | "past"
  | "difficulty"
  | "high"
  | "amount"
  | "rate"
  | "color"
  | "project"
  | "chooseProject"
  | "filter"
  | "allProjects"
  | "do"
  | "plan"
  | "delegate"
  | "review"
  | "matrix"
  | "selectPlan"
  | "date"
  | "add"
  | `task:${number}`
  | `editTask:${number}`
  | "habit"
  | "save"
  | "achievement"
  | "claim"
  | "buy"
  | "week"
  | "month";
export const TouchContext = createContext<{
  target: TouchTarget;
  offset: number;
} | null>(null);

export function TouchHint({ target }: { target: TouchTarget }) {
  const hint = useContext(TouchContext);
  if (!hint || hint.target !== target) return null;
  return <Touch offset={hint.offset} />;
}
function Touch({ offset }: { offset: number }) {
  const { colors } = useTheme();
  if (offset < -650 || offset > 290) return null;
  const approach = Math.max(0, -offset / 650);
  const release = Math.max(0, offset / 290);
  return (
    <View
      style={[
        styles.touch,
        {
          opacity: (1 - approach) * (1 - release),
          transform: [
            { translateY: 28 * approach },
            { scale: 1 + release * 0.7 },
          ],
          borderColor: colors.text,
          backgroundColor: colors.surface + "AD",
        },
      ]}
    >
      <View
        style={{
          width: 14,
          height: 14,
          borderRadius: 7,
          backgroundColor: colors.accentText,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  touch: {
    position: "absolute",
    zIndex: 2,
    left: "50%",
    top: "50%",
    marginLeft: -18,
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});

export const GesturePreview = createContext<{
  swipe?: number;
  drag?: number;
  touch: boolean;
  matrix?: boolean;
  highlight?: import("../matrix/model").MatrixQuadrant;
} | null>(null);
export function GesturePointer() {
  return <Touch offset={0} />;
}
