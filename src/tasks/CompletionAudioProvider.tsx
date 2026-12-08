import { AppState } from "react-native";
import { Asset } from "expo-asset";
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { useSettings } from "../settings/SettingsProvider";
import { FeedbackAudioPreparation } from "../audio/FeedbackAudioPreparation";
import type { FeedbackSoundId } from "../audio/model";
import { CompletionSound } from "./completionSound";

const sources: Record<FeedbackSoundId, number> = {
  classic: require("../../assets/sounds/task-complete.wav"),
  drop: require("../../assets/sounds/complete-drop.wav"),
  wood: require("../../assets/sounds/complete-wood.wav"),
  spark: require("../../assets/sounds/complete-spark.wav"),
  chord: require("../../assets/sounds/complete-chord.wav"),
  purchase: require("../../assets/sounds/purchase-coins.wav"),
  register: require("../../assets/sounds/reward-register.wav"),
  wallet: require("../../assets/sounds/reward-wallet.wav"),
  payment: require("../../assets/sounds/reward-payment.wav"),
  reward: require("../../assets/sounds/reward-sparkle.wav"),
};
export const CompletionAudioContext = createContext<(() => void) | null>(null);
const FeedbackAudioContext = createContext<{
  preview: (id: FeedbackSoundId) => void;
  reward: () => void;
  error: string | null;
} | null>(null);

export function CompletionAudioProvider({ children }: PropsWithChildren) {
  const { completionSound, rewardSound } = useSettings();
  const player = useAudioPlayer(null, {
    updateInterval: 100,
    keepAudioSessionActive: true,
  });
  const sound = useRef<CompletionSound | null>(null);
  const requested = useRef<FeedbackSoundId>("classic");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let activePreparation = () => true;
    const preparation = new FeedbackAudioPreparation(
      {
        get isLoaded() {
          return player.isLoaded;
        },
        get error() {
          return player.currentStatus.error;
        },
        get volume() {
          return player.volume;
        },
        set volume(value) {
          player.volume = value;
        },
        play: () => player.play(),
        pause: () => player.pause(),
        replace: (source) => player.replace(source),
        seekTo: (seconds) => player.seekTo(seconds),
      },
      async (id) => {
        const asset = Asset.fromModule(sources[id]);
        await asset.downloadAsync();
        return asset.localUri ?? asset.uri;
      },
      () =>
        setAudioModeAsync({
          playsInSilentMode: true,
          interruptionMode: "mixWithOthers",
          shouldPlayInBackground: false,
        }),
      (milliseconds) =>
        new Promise((resolve) => setTimeout(resolve, milliseconds)),
    );
    const current = new CompletionSound(
      {
        // Загрузка и прогрев проверяются асинхронно перед каждым запуском.
        isLoaded: true,
        get volume() {
          return player.volume;
        },
        set volume(value) {
          player.volume = value;
        },
        play: () => player.play(),
        seekTo: (seconds) => preparation.rewind(seconds, activePreparation),
      },
      async (active) => {
        activePreparation = active;
        await preparation.prepare(requested.current, active);
      },
      () => setError("Не удалось воспроизвести звук. Повторите попытку."),
    );
    sound.current = current;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        current.cancel();
        player.pause();
      }
    });
    return () => {
      subscription.remove();
      current.dispose();
      sound.current = null;
    };
  }, [player]);
  const play = useCallback(
    (id: FeedbackSoundId) => {
      setError(null);
      requested.current = id;
      sound.current?.cancel();
      try {
        player.pause();
      } catch {
        /* Плеер освобождается. */
      }
      sound.current?.request();
    },
    [player],
  );
  const complete = useCallback(
    () => play(completionSound),
    [play, completionSound],
  );
  const reward = useCallback(() => play(rewardSound), [play, rewardSound]);
  const value = useMemo(
    () => ({ preview: play, reward, error }),
    [play, reward, error],
  );
  return (
    <FeedbackAudioContext.Provider value={value}>
      <CompletionAudioContext.Provider value={complete}>
        {children}
      </CompletionAudioContext.Provider>
    </FeedbackAudioContext.Provider>
  );
}
export function useFeedbackAudio() {
  const value = useContext(FeedbackAudioContext);
  if (!value) throw new Error("Звуки приложения недоступны.");
  return value;
}
