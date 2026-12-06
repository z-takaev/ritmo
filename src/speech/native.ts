import { requireOptionalNativeModule, NativeModule } from "expo-modules-core";
import { PermissionsAndroid } from "react-native";

export type SpeechEvent = {
  sessionId: string;
  state: "recording" | "finishing" | "done" | "cancelled" | "error";
  text?: string;
  error?: string | null;
};
export type DownloadEvent = {
  operationId: string;
  state: "downloading" | "ready" | "cancelled" | "error";
  bytes?: number;
  total?: number;
  error?: string;
};
declare class SpeechModule extends NativeModule<{
  onSpeech: (event: SpeechEvent) => void;
  onDownload: (event: DownloadEvent) => void;
}> {
  modelStatus(): Promise<{ ready: boolean; downloadBytes: number }>;
  downloadModel(operationId: string): Promise<void>;
  start(sessionId: string): Promise<void>;
  stop(operationId: string): Promise<void>;
  cancel(operationId: string): Promise<void>;
}

export const speechModule =
  requireOptionalNativeModule<SpeechModule>("RitmoSpeech");

export async function requestMicrophonePermission(): Promise<
  "granted" | "denied" | "blocked"
> {
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );
  if (result === PermissionsAndroid.RESULTS.GRANTED) return "granted";
  return result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
    ? "blocked"
    : "denied";
}
