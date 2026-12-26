import { useIsFocused } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import { IconButton } from "../components/controls";
import { Button } from "../components/ui";
import { useReducedNavigationMotion } from "../navigation/motion";
import { useTheme } from "../theme/ThemeProvider";
import { typography } from "../theme/tokens";
import { DemoScene } from "./DemoScene";
import type { PlayerLesson as Lesson } from "./guides";
import { duration } from "./lessons";

export function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const { colors } = useTheme();
  const focused = useIsFocused();
  const reduced = useReducedNavigationMotion();
  const [active, setActive] = useState(AppState.currentState !== "background");
  const [paused, setPaused] = useState(false);
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const position = useRef(0);
  const startedAt = useRef(0);
  const end = duration(lesson);
  const steps = lesson.steps;
  const time = reduced ? steps[step] : elapsed;
  const finished = time >= end;
  const playing = focused && active && !paused && !finished && !reduced;

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!playing) return;
    startedAt.current = performance.now() - position.current;
    const timer = setInterval(() => {
      position.current = Math.min(end, performance.now() - startedAt.current);
      setElapsed(position.current);
    }, 1000 / 30);
    return () => clearInterval(timer);
  }, [playing, end]);

  function restart() {
    startedAt.current = performance.now();
    position.current = 0;
    setElapsed(0);
    setPaused(false);
    setStep(0);
  }

  return (
    <>
      <DemoScene lesson={lesson} time={time} reduced={reduced} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {reduced ? (
          <>
            <Text
              style={[typography.caption, { flex: 1, color: colors.secondary }]}
            >
              Кадр {step + 1} из {steps.length}
            </Text>
            <Button
              label={finished ? "Повторить" : "Следующий кадр"}
              onPress={finished ? restart : () => setStep(step + 1)}
            />
          </>
        ) : (
          <>
            <IconButton
              tone="plain"
              icon={playing ? "pause" : "play"}
              label={
                playing ? "Пауза" : finished ? "Смотреть заново" : "Продолжить"
              }
              onPress={finished ? restart : () => setPaused(!paused)}
            />
            <View
              style={{
                height: 4,
                flex: 1,
                backgroundColor: colors.border,
                borderRadius: 2,
              }}
            >
              <View
                style={{
                  height: 4,
                  width: `${(time / end) * 100}%`,
                  backgroundColor: colors.accentText,
                  borderRadius: 2,
                }}
              />
            </View>
            <Text
              style={[
                typography.caption,
                { color: colors.secondary, fontVariant: ["tabular-nums"] },
              ]}
            >
              {Math.ceil((end - time) / 1000)} с
            </Text>
            <IconButton
              tone="plain"
              icon="repeat"
              label="Повторить урок"
              onPress={restart}
            />
          </>
        )}
      </View>
    </>
  );
}
