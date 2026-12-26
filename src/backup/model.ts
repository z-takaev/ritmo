import { SCHEMA_VERSION } from "../database/migrations";
import { upgradeBackup } from "./legacy";
import {
  BACKUP_VERSION,
  MAX_BACKUP_BYTES,
  invalid,
  isRecord,
  type BackupData,
  type BackupPayload,
  type Hash,
} from "./schema";
import { validateBackupData } from "./validation";

export { addLegacyExperience } from "./legacy";
export {
  BACKUP_VERSION,
  MAX_BACKUP_BYTES,
  tableColumns,
  type BackupData,
  type BackupPayload,
  type BackupTable,
  type Cell,
  type Hash,
} from "./schema";
export { validateBackupData } from "./validation";

function checkSize(text: string): void {
  let bytes = 0;
  for (const character of text) {
    const point = character.codePointAt(0)!;
    bytes += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
    if (bytes > MAX_BACKUP_BYTES)
      throw new Error("Размер копии превышает 20 МБ.");
  }
}

export async function encodeBackup(
  data: BackupData,
  hash: Hash,
): Promise<string> {
  validateBackupData(data);
  const payload: BackupPayload = {
    app: "ritmo",
    version: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    data,
  };
  const text = JSON.stringify(payload);
  const encoded = JSON.stringify({ payload, checksum: await hash(text) });
  checkSize(encoded);
  return encoded;
}

export async function decodeBackup(
  text: string,
  hash: Hash,
): Promise<BackupPayload> {
  checkSize(text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    invalid();
  }
  if (
    !isRecord(parsed) ||
    !isRecord(parsed.payload) ||
    typeof parsed.checksum !== "string"
  )
    invalid();
  const payload = parsed.payload;
  if (payload.app !== "ritmo") invalid();
  if (
    payload.version !== BACKUP_VERSION ||
    ![9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, SCHEMA_VERSION].includes(
      Number(payload.schemaVersion),
    )
  )
    throw new Error(
      "Версия резервной копии не поддерживается. Используйте ту же версию Ritmo.",
    );
  if (
    typeof payload.createdAt !== "string" ||
    !Number.isFinite(Date.parse(payload.createdAt))
  )
    invalid();
  if ((await hash(JSON.stringify(payload))) !== parsed.checksum)
    throw new Error("Контрольная сумма не совпадает. Файл повреждён.");
  upgradeBackup(payload);
  validateBackupData(payload.data);
  return payload as BackupPayload;
}
