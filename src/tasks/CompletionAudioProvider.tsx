import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CompletionSound, type CompletionPlayer } from "./completionSound";
import { prepareCompletionAudio } from "./prepareCompletionAudio";
export const CompletionAudioContext = createContext<(() => void) | null>(null);
export function CompletionAudioProvider({ children }: PropsWithChildren) {
  const player = useAudioPlayer(
    require("../../assets/sounds/task-complete.wav"),
    { downloadFirst: true, updateInterval: 100, keepAudioSessionActive: true },
  );
  const status = useAudioPlayerStatus(player);
  const preparation = useMemo(
    () => ({ ready: false, warming: false, generation: 0 }),
    [player],
  );
  const sound = useRef<CompletionSound | null>(null);
  const pending = useRef(false);
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    preparation.generation++;
    preparation.ready = false;
    preparation.warming = false;
    const adapter: CompletionPlayer = {
      get isLoaded() {
        // Готовность после прогрева важнее запаздывающего нативного isLoaded.
        return preparation.ready;
      },
      get volume() {
        return player.volume;
      },
      set volume(value) {
        player.volume = value;
      },
      play: () => player.play(),
      seekTo: (seconds) => player.seekTo(seconds),
    };
    const current = new CompletionSound(adapter);
    sound.current = current;
    if (pending.current) {
      pending.current = false;
      current.request();
    }
    return () => {
      preparation.generation++;
      current.dispose();
      sound.current = null;
    };
  }, [player, preparation]);
  useEffect(() => {
    if (!requested) return;
    if (preparation.ready) {
      if (status.isLoaded) sound.current?.loaded();
      return;
    }
    if (!status.isLoaded || preparation.warming) return;
    preparation.warming = true;
    const generation = preparation.generation;
    const active = () => preparation.generation === generation;
    void (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          interruptionMode: "mixWithOthers",
          shouldPlayInBackground: false,
        });
        await prepareCompletionAudio(
          player,
          () => new Promise((resolve) => setTimeout(resolve, 250)),
          active,
        );
      } catch {
        /* Ошибка обратной связи не блокирует выполнение. */
      } finally {
        if (active()) {
          preparation.ready = true;
          preparation.warming = false;
          sound.current?.loaded();
        }
      }
    })();
  }, [player, preparation, status.isLoaded, requested]);
  const request = useCallback(() => {
    setRequested(true);
    if (sound.current) sound.current.request();
    else pending.current = true;
  }, []);
  return (
    <CompletionAudioContext.Provider value={request}>
      {children}
    </CompletionAudioContext.Provider>
  );
}
