import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { rewardSounds, validateRewardSound } from "../src/audio/model";
import { SettingsRepository } from "../src/settings/repository";
import { BackupRepository } from "../src/backup/repository";
import { decodeBackup, encodeBackup } from "../src/backup/model";
import { applyMigrations } from "../src/database/migrations";
import { openTestDatabase } from "./sqlite";
const hash = async (value: string) =>
  createHash("sha256").update(value).digest("hex");

test("Пять звуков награды сохраняются независимо от звука выполнения задач; неверный ID отклоняется", async () => {
  const db = openTestDatabase();
  try {
    await applyMigrations(db.adapter);
    const settings = new SettingsRepository(db.adapter);
    assert.equal(await settings.rewardSound(), "purchase");
    await settings.saveCompletionSound("drop");
    assert.equal(rewardSounds.length, 5);
    for (const sound of rewardSounds) {
      await settings.saveRewardSound(sound.id);
      assert.equal(
        await new SettingsRepository(db.adapter).rewardSound(),
        sound.id,
      );
      assert.equal(await settings.completionSound(), "drop");
    }
    await settings.saveCompletionSound("wood");
    assert.equal(await settings.rewardSound(), "reward");
    assert.throws(() => validateRewardSound("classic"));
    await assert.rejects(settings.saveRewardSound("classic" as never));
    assert.equal(await settings.rewardSound(), "reward");
  } finally {
    db.native.close();
  }
});

test("Копия переносит оба выбора; старые данные/сброс используют Монету, повреждённый выбор не заменяет данные", async () => {
  const source = openTestDatabase(),
    target = openTestDatabase();
  try {
    await applyMigrations(source.adapter);
    await applyMigrations(target.adapter);
    const settings = new SettingsRepository(source.adapter),
      restored = new SettingsRepository(target.adapter);
    const backup = new BackupRepository(source.adapter),
      targetBackup = new BackupRepository(target.adapter);
    await settings.saveRewardSound("wallet");
    await settings.saveCompletionSound("spark");
    const encoded = await encodeBackup(await backup.exportData(), hash);
    const decoded = await decodeBackup(encoded, hash);
    await targetBackup.restore(decoded.data);
    assert.equal(await restored.rewardSound(), "wallet");
    assert.equal(await restored.completionSound(), "spark");
    const corrupt = await backup.exportData();
    corrupt.app_metadata.find((row) => row.key === "reward_sound")!.value =
      '"unknown"';
    await assert.rejects(targetBackup.restore(corrupt));
    assert.equal(await restored.rewardSound(), "wallet");
    const legacy = await backup.exportData();
    legacy.app_metadata = legacy.app_metadata.filter(
      (row) => row.key !== "reward_sound",
    );
    await targetBackup.restore(legacy);
    assert.equal(await restored.rewardSound(), "purchase");
    assert.equal(await restored.completionSound(), "spark");
    await settings.saveRewardSound("payment");
    await backup.clear();
    assert.equal(await settings.rewardSound(), "purchase");
  } finally {
    source.native.close();
    target.native.close();
  }
});

test("Четыре новых эффекта покупки короткие, с одинаковым уровнем и разными файлами; существующая монета неизменна", () => {
  const files = [
    "reward-register.wav",
    "reward-wallet.wav",
    "reward-payment.wav",
    "reward-sparkle.wav",
  ];
  const hashes = new Set<string>();
  for (const file of files) {
    const data = readFileSync(`assets/sounds/${file}`);
    assert.equal(data.toString("ascii", 0, 4), "RIFF");
    assert.equal(data.toString("ascii", 8, 12), "WAVE");
    assert.equal(data.readUInt16LE(20), 1);
    assert.equal(data.readUInt16LE(22), 1);
    assert.equal(data.readUInt32LE(24), 44100);
    assert.equal(data.readUInt16LE(34), 16);
    const count = data.readUInt32LE(40) / 2;
    const samples = Array.from(
      { length: count },
      (_, index) => data.readInt16LE(44 + index * 2) / 32768,
    );
    assert.ok(count / 44100 >= 0.15 && count / 44100 <= 0.45);
    assert.ok(Math.max(...samples.map(Math.abs)) <= 0.53);
    const rms = Math.sqrt(
      samples.reduce((sum, value) => sum + value ** 2, 0) / count,
    );
    assert.ok(rms >= 0.09 && rms <= 0.11);
    assert.ok(
      Math.abs(samples.reduce((sum, value) => sum + value, 0) / count) < 0.001,
    );
    assert.equal(samples[0], 0);
    assert.equal(samples.at(-1), 0);
    hashes.add(createHash("sha256").update(data).digest("hex"));
  }
  assert.equal(hashes.size, 4);
  assert.equal(
    createHash("sha256")
      .update(readFileSync("assets/sounds/purchase-coins.wav"))
      .digest("hex"),
    "269fb54c69d541591b46bf84dd600c4c2c86a101c8cc4bdb5be6c0a6fa6370e7",
  );
});
