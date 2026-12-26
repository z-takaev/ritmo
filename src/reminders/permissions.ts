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

// Пустой объект Android обязателен: SDK иначе передаёт undefined в нативный вызов.
const permissionOptions: PermissionRequest = {
  android: {},
  ios: { allowAlert: true, allowSound: true, allowBadge: false },
};

export async function ensureReminderPermission(
  adapter: PermissionAdapter,
): Promise<void> {
  await adapter.createChannel();
  const current = await adapter.get();
  if (current.granted) return;
  if (
    !current.canAskAgain ||
    !(await adapter.request(permissionOptions)).granted
  )
    throw new Error("Разрешите уведомления Ritmo в настройках Android.");
}

export async function manageReminderPermission(
  adapter: PermissionAdapter,
  openSettings: () => Promise<void>,
): Promise<PermissionStatus> {
  const current = await adapter.get();
  if (current.granted || !current.canAskAgain) {
    await openSettings();
    return current;
  }
  await adapter.createChannel();
  return adapter.request(permissionOptions);
}
