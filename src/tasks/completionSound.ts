// Нативный плеер передаётся через небольшой интерфейс, чтобы проверить холодный запуск.
export interface CompletionPlayer {
  readonly isLoaded: boolean;
  volume: number;
  play(): void;
  seekTo(seconds: number): Promise<void>;
}

export class CompletionSound {
  private pending = false;
  private running = false;
  private started = false;
  private disposed = false;
  private generation = 0;

  constructor(
    private readonly player: CompletionPlayer,
    private readonly prepare?: (active: () => boolean) => Promise<void>,
    private readonly onError?: (error: unknown) => void,
  ) {}

  request(): void {
    this.pending = true;
    void this.flush();
  }

  loaded(): void {
    void this.flush();
  }

  cancel(): void {
    this.pending = false;
    this.generation++;
  }

  dispose(): void {
    this.disposed = true;
    this.pending = false;
  }

  private async flush(): Promise<void> {
    if (
      this.disposed ||
      this.running ||
      !this.pending ||
      (!this.started && !this.player.isLoaded)
    )
      return;
    const generation = this.generation;
    this.running = true;
    this.pending = false;
    try {
      const active = () => !this.disposed && generation === this.generation;
      if (this.prepare) await this.prepare(active);
      if (!active()) return;
      // Первая отметка играет с начала без лишнего seek. После конца трека
      // Android может сообщать isLoaded=false: повторный seek возвращает его в READY.
      if (this.started) await this.player.seekTo(0);
      if (this.disposed || generation !== this.generation) return;
      this.player.volume = 0.32;
      this.player.play();
      this.started = true;
    } catch (error) {
      if (!this.disposed && generation === this.generation)
        this.onError?.(error);
      // Звук — обратная связь; ошибка аудио не меняет сохранённое выполнение.
    } finally {
      this.running = false;
      if (this.pending && !this.disposed) void this.flush();
    }
  }
}
