import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FeedbackAudioPreparation,
  type FeedbackAudioPlayer,
} from "../src/audio/FeedbackAudioPreparation";
import {
  completionSounds,
  rewardSounds,
  type FeedbackSoundId,
} from "../src/audio/model";
import { CompletionSound } from "../src/tasks/completionSound";

function fixture() {
  const audible: string[] = [],
    warmed: string[] = [],
    loaded: string[] = [];
  let uri = "",
    ready = false,
    buffering = false,
    configurations = 0;
  let complete: (() => void) | null = null;
  let fail: ((error: unknown) => void) | null = null;
  let requested: FeedbackSoundId = "classic";
  let activePreparation = () => true;
  const player: FeedbackAudioPlayer = {
    volume: 0.32,
    error: null,
    get isLoaded() {
      return ready;
    },
    replace(source) {
      uri = source.uri;
      ready = false;
      buffering = true;
    },
    play() {
      assert.equal(ready, true, "Звук запускается только после READY");
      if (this.volume > 0) {
        audible.push(uri);
        ready = false;
        complete?.();
      } else warmed.push(uri);
    },
    pause() {},
    async seekTo() {
      ready = false;
      buffering = true;
    },
  };
  const preparation = new FeedbackAudioPreparation(
    player,
    async (id) => {
      loaded.push(id);
      return id;
    },
    async () => {
      configurations++;
    },
    async (milliseconds) => {
      if (milliseconds === 250)
        ready = false; // Короткий клип уже достиг ENDED при прогреве.
      else if (buffering) {
        buffering = false;
        ready = true;
      }
    },
  );
  const sound = new CompletionSound(
    {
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
      await preparation.prepare(requested, active);
    },
    (error) => fail?.(error),
  );
  return {
    player,
    preparation,
    sound,
    audible,
    warmed,
    loaded,
    configurations: () => configurations,
    play(id: FeedbackSoundId) {
      return new Promise<void>((resolve, reject) => {
        complete = resolve;
        fail = reject;
        requested = id;
        sound.cancel();
        sound.request();
      });
    },
  };
}

test(
  "Все пять вариантов и покупка играют через один плеер после загрузки и прогрева",
  { timeout: 1000 },
  async () => {
    const f = fixture();
    const ids: FeedbackSoundId[] = [
      ...completionSounds.map((sound) => sound.id),
      "purchase",
    ];
    for (const id of ids) await f.play(id);
    assert.deepEqual(f.audible, ids);
    assert.deepEqual(f.warmed, ids);
    assert.deepEqual(f.loaded, ids);
    assert.equal(f.configurations(), 1);
    f.sound.dispose();
  },
);

test(
  "Повтор после ENDED сначала перематывает: READY ожидается после seek, без повторного прогрева",
  { timeout: 1000 },
  async () => {
    const f = fixture();
    await f.play("drop");
    await f.play("drop");
    await f.play("purchase");
    await f.play("purchase");
    assert.deepEqual(f.audible, ["drop", "drop", "purchase", "purchase"]);
    assert.deepEqual(f.warmed, ["drop", "purchase"]);
    assert.deepEqual(f.loaded, ["drop", "purchase"]);
    f.sound.dispose();
  },
);

test("Отмена загрузки старого варианта не заменяет источник и не запускает звук", async () => {
  const f = fixture();
  let active = true;
  let finish!: (uri: string) => void;
  const prep = new FeedbackAudioPreparation(
    f.player,
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    async () => {},
    async () => {},
  );
  const loading = prep.prepare("wood", () => active);
  await Promise.resolve();
  active = false;
  finish("wood");
  await loading;
  assert.deepEqual(f.audible, []);
  assert.deepEqual(f.warmed, []);
});

test("Ошибка загрузки/декодирования видна вызывающему коду, а недогруженный плеер не играет", async () => {
  const f = fixture();
  const downloadFailure = new FeedbackAudioPreparation(
    f.player,
    async () => {
      throw new Error("download");
    },
    async () => {},
    async () => {},
  );
  await assert.rejects(
    downloadFailure.prepare("spark", () => true),
    /download/,
  );
  Object.assign(f.player, { error: "decode failure" });
  await assert.rejects(
    f.preparation.prepare("chord", () => true),
    /звуковой файл/,
  );
  assert.deepEqual(f.audible, []);
});

test("Уход в фон при прогреве не включает слышимый звук после завершения ожидания", async () => {
  const f = fixture();
  let finish!: () => void;
  let active = true;
  const prep = new FeedbackAudioPreparation(
    f.player,
    async () => "purchase",
    async () => {},
    (milliseconds) => {
      if (milliseconds === 250)
        return new Promise((resolve) => {
          finish = resolve;
        });
      Object.defineProperty(f.player, "isLoaded", {
        configurable: true,
        get: () => true,
      });
      return Promise.resolve();
    },
  );
  let reachedWarm!: () => void;
  const warming = new Promise<void>((resolve) => {
    reachedWarm = resolve;
  });
  f.player.play = () => {
    assert.equal(f.player.volume, 0);
    reachedWarm();
  };
  const preparing = prep.prepare("purchase", () => active);
  await warming;
  active = false;
  finish();
  await preparing;
  assert.deepEqual(f.audible, []);
});

test(
  "Все пять вариантов покупки/выполнения цели воспроизводятся и повторяются через общий плеер",
  { timeout: 1000 },
  async () => {
    const f = fixture();
    for (const sound of rewardSounds) {
      await f.play(sound.id);
      await f.play(sound.id);
    }
    assert.deepEqual(
      f.audible,
      rewardSounds.flatMap((sound) => [sound.id, sound.id]),
    );
    assert.deepEqual(
      f.warmed,
      rewardSounds.map((sound) => sound.id),
    );
    assert.equal(f.configurations(), 1);
    f.sound.dispose();
  },
);
