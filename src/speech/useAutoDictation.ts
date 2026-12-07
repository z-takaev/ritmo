import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import type { useDictation } from "./useDictation";

export function useAutoDictation(
  enabled: boolean,
  ready: boolean,
  dictation: ReturnType<typeof useDictation>,
  title: string,
) {
  const focused = useIsFocused();
  const started = useRef(false);
  const current = useRef({ dictation, title });
  current.current = { dictation, title };
  useEffect(() => {
    if (!enabled || !ready || !focused || started.current) return;
    // Дождаться появления панели, чтобы разрешения не перебивали её переход.
    const timeout = setTimeout(() => {
      if (AppState.currentState !== "active") return;
      started.current = true;
      if (current.current.dictation.phase !== "idle") return;
      void current.current.dictation.toggle("title", current.current.title);
    }, 350);
    return () => clearTimeout(timeout);
  }, [enabled, ready, focused]);
}
