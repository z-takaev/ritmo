import { useContext } from "react";
import { CompletionAudioContext } from "./CompletionAudioProvider";
export function useCompletionSound(): () => void {
  const request = useContext(CompletionAudioContext);
  if (!request) throw new Error("Звук выполнения недоступен.");
  return request;
}
