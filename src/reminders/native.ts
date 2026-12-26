import {
  ensureReminderPermission,
  manageReminderPermission,
  type PermissionAdapter,
} from "./permissions";
import * as Notifications from "expo-notifications";
import { Linking, Platform } from "react-native";
import type { ReminderAdapter } from "./model";
const channelId = "ritmo-tasks";
async function channel() {
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync(channelId, {
      name: "Напоминания задач",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
}
const permissions: PermissionAdapter = {
  createChannel: channel,
  get: Notifications.getPermissionsAsync,
  request: Notifications.requestPermissionsAsync,
};

export function requestReminderPermission() {
  return ensureReminderPermission(permissions);
}

export function manageReminderNotifications() {
  return manageReminderPermission(permissions, () => Linking.openSettings());
}

export const notificationAdapter: ReminderAdapter = {
  async list() {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled
      .filter((item) => item.identifier.startsWith("ritmo:task:"))
      .map((item) => ({
        identifier: item.identifier,
        title: item.content.title ?? "",
        timestamp: Number(item.content.data?.reminderAt),
      }));
  },
  cancel: (identifier) =>
    Notifications.cancelScheduledNotificationAsync(identifier),
  async permitted() {
    return (await Notifications.getPermissionsAsync()).granted;
  },
  async schedule(reminder) {
    await channel();
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.identifier,
      content: {
        title: reminder.title,
        body: "Время для вашей задачи",
        sound: "default",
        data: { reminderAt: reminder.timestamp },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(reminder.timestamp),
        channelId,
        delivery: "bestEffort",
      },
    });
  },
};
