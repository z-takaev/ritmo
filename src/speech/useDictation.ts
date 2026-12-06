import { useEffect, useRef, useState } from "react";
import { Keyboard, Linking } from "react-native";
import { DictationDraft, type DictationField } from "./model";
import { requestMicrophonePermission, speechModule } from "./native";

type Phase =
  | "idle"
  | "checking"
  | "offer"
  | "downloading"
  | "permission"
  | "starting"
  | "recording"
  | "finishing";
let nextOperation = 0;

export function useDictation(
  onText: (field: DictationField, text: string) => void,
) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [field, setField] = useState<DictationField | null>(null);
  const [downloadBytes, setDownloadBytes] = useState(35_337_796);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [settingsRequired, setSettingsRequired] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const operation = useRef<string | null>(null);
  const startRequest = useRef<Promise<void> | null>(null);
  const mounted = useRef(false);
  const draft = useRef(new DictationDraft());
  const textHandler = useRef(onText);
  textHandler.current = onText;

  const reset = () => {
    operation.current = null;
    startRequest.current = null;
    draft.current.clear();
    setField(null);
    setPhase("idle");
  };

  useEffect(() => {
    mounted.current = true;
    const speech = speechModule?.addListener("onSpeech", (event) => {
      if (event.sessionId !== operation.current) return;
      if (typeof event.text === "string" && event.state !== "cancelled") {
        const update = draft.current.accept(event.sessionId, event.text);
        if (update) textHandler.current(update.field, update.text);
      }
      if (event.state === "recording" || event.state === "finishing")
        setPhase(event.state);
      else {
        if (event.state === "error")
          setError(event.error || "Не удалось распознать речь.");
        if (event.state === "cancelled")
          setMessage(
            "Диктовка остановлена. Уже введённый текст сохранён в поле.",
          );
        if (event.state === "done" && !event.text?.trim())
          setMessage("Речь не распознана. Попробуйте ещё раз.");
        reset();
      }
    });
    const download = speechModule?.addListener("onDownload", (event) => {
      if (event.operationId !== operation.current) return;
      if (event.state === "downloading") {
        setProgress(
          event.total ? Math.min(1, (event.bytes ?? 0) / event.total) : 0,
        );
      } else {
        if (event.state === "error")
          setError(
            event.error ||
              "Не удалось скачать модель. Проверьте интернет и повторите.",
          );
        if (event.state === "ready")
          setMessage(
            "Модель готова. Нажмите микрофон для диктовки без интернета.",
          );
        if (event.state === "cancelled")
          setMessage("Загрузка отменена. Её можно запустить снова.");
        reset();
      }
    });
    return () => {
      mounted.current = false;
      speech?.remove();
      download?.remove();
      draft.current.clear();
      const id = operation.current;
      if (id)
        void (startRequest.current ?? Promise.resolve())
          .then(() => speechModule?.cancel(id))
          .catch(() => undefined);
      operation.current = null;
    };
  }, []);

  const toggle = async (target: DictationField, original: string) => {
    if (operation.current) {
      if (phase === "recording" && target === field) {
        setPhase("finishing");
        try {
          await speechModule?.stop(operation.current);
        } catch {
          if (mounted.current) setError("Не удалось остановить диктовку.");
        }
      }
      return;
    }
    Keyboard.dismiss();
    setError(null);
    setMessage(null);
    setSettingsRequired(false);
    if (!speechModule) {
      setError(
        "Диктовка доступна в Android-сборке Ritmo. В Expo Go она не поддерживается.",
      );
      return;
    }
    const id = `speech-${Date.now()}-${++nextOperation}`;
    operation.current = id;
    setField(target);
    setPhase("checking");
    try {
      const status = await speechModule.modelStatus();
      if (!mounted.current || operation.current !== id) return;
      setDownloadBytes(status.downloadBytes);
      if (!status.ready) {
        operation.current = null;
        setPhase("offer");
        return;
      }
      setPhase("permission");
      const permission = await requestMicrophonePermission();
      if (!mounted.current || operation.current !== id) return;
      if (permission !== "granted") {
        setError("Для диктовки разрешите доступ к микрофону.");
        setSettingsRequired(permission === "blocked");
        reset();
        return;
      }
      draft.current.begin(id, target, original);
      setPhase("starting");
      const request = speechModule.start(id);
      startRequest.current = request;
      await request;
    } catch (reason) {
      if (!mounted.current || operation.current !== id) return;
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось запустить диктовку.",
      );
      reset();
    }
  };

  const download = async () => {
    if (!speechModule || operation.current) return;
    const id = `download-${Date.now()}-${++nextOperation}`;
    operation.current = id;
    setError(null);
    setMessage(null);
    setProgress(0);
    setPhase("downloading");
    try {
      await speechModule.downloadModel(id);
    } catch (reason) {
      if (!mounted.current || operation.current !== id) return;
      setError(
        reason instanceof Error ? reason.message : "Не удалось скачать модель.",
      );
      reset();
    }
  };

  const cancel = async () => {
    if (phase === "offer" || phase === "checking" || phase === "permission") {
      reset();
      return;
    }
    const id = operation.current;
    try {
      await startRequest.current;
      if (id && operation.current === id) await speechModule?.cancel(id);
    } catch {
      if (mounted.current) setError("Не удалось отменить операцию.");
    }
  };

  return {
    phase,
    field,
    error,
    message,
    progress,
    downloadBytes,
    settingsRequired,
    active: [
      "checking",
      "permission",
      "starting",
      "recording",
      "finishing",
    ].includes(phase),
    toggle,
    download,
    cancel,
    openSettings: () => {
      void Linking.openSettings().catch(() =>
        setError("Не удалось открыть настройки приложения."),
      );
    },
    offerDownload: () => {
      setError(null);
      setPhase("offer");
    },
  };
}
