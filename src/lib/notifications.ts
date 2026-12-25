import { isAndroidNative, PockettoNative } from "@/lib/pocketto-native";
import {
  applyNativeReminderSnapshot,
  applyNativeShortcutSnapshot,
  reminderNotifyId,
  toNativeReminderSnapshots,
  toNativeShortcutSnapshots,
} from "@/lib/native-reminders";
import type { NativeReminderSnapshot, Reminder, Shortcut } from "@/lib/types";

let nextNotifyId = 1000;

export function allocateNotifyId(): number {
  nextNotifyId += 1;
  return nextNotifyId;
}

export async function ensureNotificationPermission(): Promise<"granted" | "denied" | "prompt"> {
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const current = await LocalNotifications.checkPermissions();
    if (current.display === "granted") return "granted";
    const requested = await LocalNotifications.requestPermissions();
    return requested.display === "granted" ? "granted" : "denied";
  } catch {
    if (typeof Notification === "undefined") return "denied";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    const result = await Notification.requestPermission();
    return result === "granted" ? "granted" : "denied";
  }
}

export async function syncNativeReminders(
  reminders: Reminder[],
  notifyEnabled: boolean,
  shortcuts: Shortcut[] = [],
): Promise<void> {
  if (!isAndroidNative()) return;
  const items = [
    ...toNativeReminderSnapshots(
      reminders.map((item) => ({ ...item, notifyId: reminderNotifyId(item) })),
      notifyEnabled,
    ),
    ...toNativeShortcutSnapshots(shortcuts, notifyEnabled),
  ];
  try {
    await PockettoNative.syncReminders({ items });
  } catch {
    /* plugin missing in a web preview of the native bundle */
  }
}

export async function readNativeReminderSnapshot(): Promise<NativeReminderSnapshot[]> {
  if (!isAndroidNative()) return [];
  try {
    const result = await PockettoNative.getReminderSnapshot();
    return Array.isArray(result.items) ? result.items : [];
  } catch {
    return [];
  }
}

export async function reconcileRemindersFromNative(reminders: Reminder[]): Promise<Reminder[]> {
  const snapshots = await readNativeReminderSnapshot();
  return applyNativeReminderSnapshot(
    reminders,
    snapshots.filter((item) => item.kind !== "shortcut"),
  );
}

export async function reconcileShortcutsFromNative(shortcuts: Shortcut[]): Promise<Shortcut[]> {
  const snapshots = await readNativeReminderSnapshot();
  return applyNativeShortcutSnapshot(shortcuts, snapshots);
}

export async function scheduleReminderNotification(reminder: Reminder, body: string): Promise<number | null> {
  if (!reminder.at) return null;
  const when = new Date(reminder.at);
  if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) return null;
  const id = reminder.notifyId && reminder.notifyId > 0 ? reminder.notifyId : allocateNotifyId();

  if (isAndroidNative()) {
    return id;
  }

  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.createChannel({
      id: "pocketto-reminders",
      name: "Reminders",
      importance: 5,
      visibility: 1,
    });
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: reminder.title,
          body,
          schedule: { at: when, allowWhileIdle: true },
          channelId: "pocketto-reminders",
          extra: { reminderId: reminder.id },
        },
      ],
    });
    return id;
  } catch {
    // Web fallback while the page is open.
    const delay = when.getTime() - Date.now();
    if (delay > 0 && delay < 2_147_000_000 && typeof Notification !== "undefined" && Notification.permission === "granted") {
      window.setTimeout(() => {
        try {
          new Notification(reminder.title, { body });
        } catch {
          /* ignore */
        }
      }, delay);
    }
    return id;
  }
}

export async function cancelReminderNotification(notifyId?: number | null) {
  if (!notifyId) return;
  if (isAndroidNative()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.cancel({ notifications: [{ id: notifyId }] });
  } catch {
    /* ignore */
  }
}

export async function requestExactAlarmPermissionIfNeeded(): Promise<void> {
  if (isAndroidNative()) {
    try {
      await PockettoNative.requestExactAlarmPermission();
    } catch {
      /* inexact fallback still schedules the reminder */
    }
    return;
  }
  // Capacitor Local Notifications schedules with allowWhileIdle; on Android 12+
  // exact alarms may require SCHEDULE_EXACT_ALARM. We declare the permission in
  // the manifest; Play may still prompt the user via system settings.
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    if ("requestExactNotificationPermission" in LocalNotifications) {
      await (LocalNotifications as { requestExactNotificationPermission?: () => Promise<unknown> }).requestExactNotificationPermission?.();
    }
  } catch {
    /* not available on this platform/plugin version */
  }
}
