import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CompletionSound,
  type CompletionPlayer,
} from "../src/tasks/completionSound";

function fixture(loaded = false) {
  const calls: string[] = [];
  const player: CompletionPlayer = {
    isLoaded: loaded,
    volume: 1,
    play() {
      calls.push("play");
    },
    async seekTo(seconds) {
      calls.push(`seek:${seconds}`);
    },
  };
  return { player, calls, sound: new CompletionSound(player) };
}

test("Первая отметка до загрузки сохраняется и играет после готовности без seek", () => {
  const { player, calls, sound } = fixture();
  sound.request();
  sound.loaded();
  assert.deepEqual(calls, []);
  Object.assign(player, { isLoaded: true });
  sound.loaded();
  assert.deepEqual(calls, ["play"]);
  assert.equal(player.volume, 0.32);
  sound.loaded();
  assert.deepEqual(calls, ["play"]);
});

test("Первая отметка на готовом плеере играет сразу; следующая перематывает даже после ENDED", async () => {
  const { player, calls, sound } = fixture(true);
  sound.request();
  assert.deepEqual(calls, ["play"]);
  Object.assign(player, { isLoaded: false });
  sound.request();
  await Promise.resolve();
  assert.deepEqual(calls, ["play", "seek:0", "play"]);
});

test("Быстрые отметки не запускают конкурирующие перемотки", async () => {
  const { player, calls, sound } = fixture(true);
  let finishSeek!: () => void;
  player.seekTo = () => {
    calls.push("seek:0");
    return new Promise<void>((resolve) => {
      finishSeek = resolve;
    });
  };
  sound.request();
  sound.request();
  sound.request();
  assert.deepEqual(calls, ["play", "seek:0"]);
  finishSeek();
  await Promise.resolve();
  assert.deepEqual(calls, ["play", "seek:0", "play", "seek:0"]);
  finishSeek();
  await Promise.resolve();
  assert.deepEqual(calls, ["play", "seek:0", "play", "seek:0", "play"]);
});

test("После освобождения плеера ожидающий звук не запускается", async () => {
  const cold = fixture();
  cold.sound.request();
  cold.sound.dispose();
  Object.assign(cold.player, { isLoaded: true });
  cold.sound.loaded();
  assert.deepEqual(cold.calls, []);
  const hot = fixture(true);
  let finishSeek!: () => void;
  hot.player.seekTo = () =>
    new Promise<void>((resolve) => {
      finishSeek = resolve;
    });
  hot.sound.request();
  hot.sound.request();
  hot.sound.dispose();
  finishSeek();
  await Promise.resolve();
  assert.deepEqual(hot.calls, ["play"]);
});

test("Ошибка аудио не выходит в операцию выполнения и не блокирует следующий запуск", () => {
  const { player, calls, sound } = fixture(true);
  player.play = () => {
    throw new Error("Аудио недоступно");
  };
  assert.doesNotThrow(() => sound.request());
  player.play = () => {
    calls.push("play");
  };
  sound.request();
  assert.deepEqual(calls, ["play"]);
});

test("Первый сигнал ждёт бесшумного прогрева аудиовыхода и звучит после подготовки", async () => {
  const { prepareCompletionAudio } =
    await import("../src/tasks/prepareCompletionAudio");
  const calls: string[] = [];
  let ready = false;
  let finish!: () => void;
  const native = {
    isLoaded: true,
    volume: 1,
    play() {
      calls.push(`play:${this.volume}`);
    },
    pause() {
      calls.push("pause");
    },
    async seekTo() {
      calls.push("seek");
    },
  };
  const controller = new CompletionSound({
    get isLoaded() {
      return ready;
    },
    get volume() {
      return native.volume;
    },
    set volume(value) {
      native.volume = value;
    },
    play: () => native.play(),
    seekTo: () => native.seekTo(),
  });
  const warming = prepareCompletionAudio(
    native,
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    () => true,
  );
  controller.request();
  assert.deepEqual(calls, ["play:0"]);
  finish();
  await warming;
  ready = true;
  controller.loaded();
  assert.deepEqual(calls, ["play:0", "pause", "seek", "play:0.32"]);
});

test("Освобождение плеера во время прогрева не вызывает команды на освобождённом объекте", async () => {
  const { prepareCompletionAudio } =
    await import("../src/tasks/prepareCompletionAudio");
  const calls: string[] = [];
  let active = true,
    finish!: () => void;
  const native = {
    isLoaded: true,
    volume: 1,
    play() {
      calls.push("play");
    },
    pause() {
      calls.push("pause");
    },
    async seekTo() {
      calls.push("seek");
    },
  };
  const warming = prepareCompletionAudio(
    native,
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    () => active,
  );
  active = false;
  finish();
  await warming;
  assert.deepEqual(calls, ["play"]);
});
