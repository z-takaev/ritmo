export type PermissionStatus = { granted: boolean; canAskAgain: boolean };
export type PermissionRequest = {
  android: Record<string, never>;
  ios: { allowAlert: boolean; allowSound: boolean; allowBadge: boolean };
};
export interface PermissionAdapter {
  createChannel(): Promise<void>;
  get(): Promise<PermissionStatus>;
  request(options: PermissionRequest): Promise<PermissionStatus>;
}
export async function ensureReminderPermission(
  adapter: PermissionAdapter,
): Promise<void> {
  await adapter.createChannel();
  const current = await adapter.get();
  if (current.granted) return;
  if (!current.canAskAgain)
    throw new Error("Разрешите уведомления Ritmo в настройках Android.");
  // Пустой объект Android обязателен: SDK иначе передаёт undefined в нативный вызов.
  const result = await adapter.request({
    android: {},
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  if (!result.granted)
    throw new Error("Разрешите уведомления Ritmo в настройках Android.");
}
