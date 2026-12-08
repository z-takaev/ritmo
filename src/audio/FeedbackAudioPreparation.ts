import {
  prepareCompletionAudio,
  type WarmableCompletionPlayer,
} from "../tasks/prepareCompletionAudio";
import type { FeedbackSoundId } from "./model";

export interface FeedbackAudioPlayer extends WarmableCompletionPlayer {
  replace(source: { uri: string }): void;
  readonly error: string | null;
}

// Один плеер для всех эффектов: смена файла не конкурирует с прогревом другого плеера.
export class FeedbackAudioPreparation {
  private source: FeedbackSoundId | null = null;
  private warmed = false;
  private configured = false;

  constructor(
    private readonly player: FeedbackAudioPlayer,
    private readonly load: (id: FeedbackSoundId) => Promise<string>,
    private readonly configure: () => Promise<void>,
    private readonly wait: (milliseconds: number) => Promise<void>,
  ) {}

  async prepare(id: FeedbackSoundId, active: () => boolean): Promise<void> {
    if (!active()) return;
    if (!this.configured) {
      await this.configure();
      this.configured = true;
    }
    if (!active()) return;
    if (this.source !== id) {
      const uri = await this.load(id);
      if (!active()) return;
      this.player.replace({ uri });
      this.source = id;
      this.warmed = false;
    } else {
      // ENDED не считается загруженным в нативном player.isLoaded.
      // Сначала возвращаем плеер к началу, затем ожидаем READY.
      await this.player.seekTo(0);
    }
    await this.ready(active);
    if (!active() || this.warmed) return;
    await prepareCompletionAudio(this.player, () => this.wait(250), active);
    await this.ready(active);
    if (active()) this.warmed = true;
  }

  async rewind(seconds: number, active: () => boolean): Promise<void> {
    if (!active()) return;
    await this.player.seekTo(seconds);
    await this.ready(active);
  }

  private async ready(active: () => boolean): Promise<void> {
    // seekTo на Android может завершить Promise до перехода ExoPlayer в READY.
    await this.wait(20);
    for (let attempt = 0; active(); attempt++) {
      if (this.player.error)
        throw new Error("Не удалось загрузить звуковой файл.");
      if (this.player.isLoaded) return;
      if (attempt >= 249)
        throw new Error("Звук ещё не загрузился. Повторите попытку.");
      await this.wait(20);
    }
  }
}
