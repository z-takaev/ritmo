import type { CompletionPlayer } from "./completionSound";
export interface WarmableCompletionPlayer extends CompletionPlayer {
  pause(): void;
}
// На Android первый запуск короткого клипа может уйти на подготовку аудиовыхода.
// Прогрев без звука завершается до первой слышимой отметки.
export async function prepareCompletionAudio(
  player: WarmableCompletionPlayer,
  wait: () => Promise<void>,
  active: () => boolean,
): Promise<void> {
  if (!active()) return;
  player.volume = 0;
  player.play();
  await wait();
  if (!active()) return;
  player.pause();
  await player.seekTo(0);
  if (active()) player.volume = 0.32;
}
