import { Capacitor, registerPlugin } from "@capacitor/core";
import type { NativeReminderSnapshot } from "@/lib/types";

export type PockettoNativePlugin = {
  syncReminders(options: { items: NativeReminderSnapshot[] }): Promise<void>;
  getReminderSnapshot(): Promise<{ items: NativeReminderSnapshot[] }>;
  requestExactAlarmPermission(): Promise<{ granted: boolean }>;
};

const webStub: PockettoNativePlugin = {
  async syncReminders() {
    /* web / iOS keep the existing JS notification path */
  },
  async getReminderSnapshot() {
    return { items: [] };
  },
  async requestExactAlarmPermission() {
    return { granted: true };
  },
};

export const PockettoNative = registerPlugin<PockettoNativePlugin>("PockettoNative", {
  web: webStub,
});

export function isAndroidNative(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
}
