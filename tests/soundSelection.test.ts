import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { completionSounds, validateCompletionSound } from "../src/audio/model";
import { SettingsRepository } from "../src/settings/repository";
import { BackupRepository } from "../src/backup/repository";
import { applyMigrations } from "../src/database/migrations";
import { CompletionSound } from "../src/tasks/completionSound";
import { openTestDatabase } from "./sqlite";

test("Выбор звука сохраняется и переносится в копии, сброс и старые данные возвращают текущий звук", async () => {
  const source = openTestDatabase(),
    target = openTestDatabase();
  try {
    await applyMigrations(source.adapter);
    await applyMigrations(target.adapter);
    const settings = new SettingsRepository(source.adapter);
    assert.equal(await settings.completionSound(), "classic");
    for (const sound of completionSounds) {
      await settings.saveCompletionSound(sound.id);
      assert.equal(await settings.completionSound(), sound.id);
    }
    await new BackupRepository(target.adapter).restore(
      await new BackupRepository(source.adapter).exportData(),
    );
    assert.equal(
      await new SettingsRepository(target.adapter).completionSound(),
      "chord",
    );
    await new BackupRepository(source.adapter).clear();
    assert.equal(await settings.completionSound(), "classic");
    assert.throws(() => validateCompletionSound("unknown"));
    await assert.rejects(settings.saveCompletionSound("unknown" as never));
    const corrupted = await new BackupRepository(target.adapter).exportData();
    corrupted.app_metadata.find(
      (row) => row.key === "completion_sound",
    )!.value = '"unknown"';
    await assert.rejects(
      new BackupRepository(source.adapter).restore(corrupted),
    );
    assert.equal(await settings.completionSound(), "classic");
  } finally {
    source.native.close();
    target.native.close();
  }
});

test("Отмена отложенного звука при смене варианта не запускает старый звук после загрузки", () => {
  const played: string[] = [];
  const player = {
    isLoaded: false,
    volume: 0,
    play: () => {
      played.push("play");
    },
    seekTo: async () => {},
  };
  const sound = new CompletionSound(player);
  sound.request();
  sound.cancel();
  player.isLoaded = true;
  sound.loaded();
  assert.deepEqual(played, []);
  sound.request();
  assert.deepEqual(played, ["play"]);
});

test("Смена звука или уход в фон во время перемотки отменяет предыдущее воспроизведение", async () => {
  let finish!: () => void;
  let plays = 0;
  const player = {
    isLoaded: true,
    volume: 0,
    play: () => {
      plays++;
    },
    seekTo: () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  };
  const sound = new CompletionSound(player);
  sound.request();
  sound.request();
  sound.cancel();
  finish();
  await Promise.resolve();
  assert.equal(plays, 1);
  sound.request();
  finish();
  await Promise.resolve();
  assert.equal(plays, 2);
});

test("Пять новых оригинальных WAV короткие, без перегруза и скачков на краях; текущий звук сохранён", () => {
  const names = [
    "complete-drop.wav",
    "complete-wood.wav",
    "complete-spark.wav",
    "complete-chord.wav",
    "purchase-coins.wav",
  ];
  const signatures = new Set<string>();
  for (const name of names) {
    const data = readFileSync(`assets/sounds/${name}`);
    assert.equal(data.toString("ascii", 0, 4), "RIFF");
    assert.equal(data.toString("ascii", 8, 12), "WAVE");
    assert.equal(data.readUInt16LE(20), 1);
    assert.equal(data.readUInt16LE(22), 1);
    assert.equal(data.readUInt32LE(24), 44100);
    assert.equal(data.readUInt16LE(34), 16);
    const samples = Array.from(
      { length: data.readUInt32LE(40) / 2 },
      (_, index) => data.readInt16LE(44 + index * 2) / 32768,
    );
    const duration = samples.length / 44100;
    assert.ok(duration >= 0.1 && duration <= 0.45);
    const peak = Math.max(...samples.map(Math.abs));
    const rms = Math.sqrt(
      samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length,
    );
    assert.ok(peak <= 0.53 && peak > 0.25);
    assert.ok(rms >= 0.07 && rms <= 0.11);
    assert.equal(samples[0], 0);
    assert.equal(samples.at(-1), 0);
    assert.ok(
      Math.abs(
        samples.reduce((sum, sample) => sum + sample, 0) / samples.length,
      ) < 0.001,
    );
    signatures.add(data.toString("base64"));
  }
  assert.equal(signatures.size, 5);
  assert.equal(
    readFileSync("assets/sounds/task-complete.wav").byteLength,
    15038,
  );
});
