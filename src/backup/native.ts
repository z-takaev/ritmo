import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import { File, Directory, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  openDatabaseAsync,
  deleteDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";
import { migrateDatabase } from "../database/migrations";
import {
  decodeBackup,
  encodeBackup,
  MAX_BACKUP_BYTES,
  type BackupPayload,
} from "./model";
import { BackupRepository } from "./repository";
const hash = (text: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
export async function exportBackup(database: SQLiteDatabase): Promise<void> {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("На устройстве недоступно меню отправки файлов.");
  const text = await encodeBackup(
    await new BackupRepository(database).exportData(),
    hash,
  );
  const file = new File(
    Paths.cache,
    `ritmo-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
  );
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    dialogTitle: "Сохранить резервную копию Ritmo",
    UTI: "public.json",
  });
}
export async function selectBackup(): Promise<BackupPayload | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/plain", "application/octet-stream"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  if ((asset.size ?? file.size) > MAX_BACKUP_BYTES)
    throw new Error("Размер копии превышает 20 МБ.");
  const payload = await decodeBackup(await file.text(), hash);
  // Эксклюзивные транзакции Expo используют отдельные соединения.
  // Временный файл разделяет схему между ними; :memory: — нет.
  const directory = new Directory(Paths.cache, "ritmo-import");
  directory.create({ idempotent: true, intermediates: true });
  const name = `validation-${Crypto.randomUUID()}.db`;
  const staging = await openDatabaseAsync(
    name,
    { useNewConnection: true },
    directory.uri,
  );
  try {
    await migrateDatabase(staging);
    await new BackupRepository(staging).restore(payload.data);
  } finally {
    try {
      await staging.closeAsync();
    } finally {
      await deleteDatabaseAsync(name, directory.uri);
    }
  }
  return payload;
}
