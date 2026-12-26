import { Capacitor, registerPlugin } from "@capacitor/core";
import type { NativeReminderSnapshot, PocketAttachment } from "@/lib/types";

export type NativeShareItem = {
  id: string;
  name: string;
  mime: string;
  size: number;
  kind: PocketAttachment["kind"];
  cachePath?: string;
  uri?: string;
  error?: string;
};

export type PockettoNativePlugin = {
  syncReminders(options: { items: NativeReminderSnapshot[] }): Promise<void>;
  getReminderSnapshot(): Promise<{ items: NativeReminderSnapshot[] }>;
  requestExactAlarmPermission(): Promise<{ granted: boolean }>;
  speechAvailable(): Promise<{ available: boolean }>;
  startSpeech(options: { locale: string }): Promise<{ text: string; isFinal: boolean }>;
  stopSpeech(): Promise<void>;
  openAppSettings(): Promise<void>;
  consumeSharedAttachments(): Promise<{ items: NativeShareItem[] }>;
  persistAttachment(options: { cachePath: string; id: string; name: string }): Promise<{ uri: string; size: number }>;
  deleteAttachment(options: { uri: string }): Promise<void>;
  openAttachment(options: { uri: string; mime: string }): Promise<void>;
  pinShortcut(options: { id: string; label: string }): Promise<{ supported: boolean }>;
  isSecureKeyStoreAvailable(): Promise<{ available: boolean }>;
  loadSecureKeys(): Promise<{ keys: Record<string, string> }>;
  saveSecureKeys(options: { keys: Record<string, string> }): Promise<void>;
  clearSecureKeys(): Promise<void>;
  addListener(
    eventName: "speechPartial" | "speechFinal" | "speechError",
    listenerFunc: (event: { text?: string; isFinal?: boolean; code?: string }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
};

const webStub: PockettoNativePlugin = {
  async syncReminders() {},
  async getReminderSnapshot() {
    return { items: [] };
  },
  async requestExactAlarmPermission() {
    return { granted: true };
  },
  async speechAvailable() {
    return { available: false };
  },
  async startSpeech() {
    throw Object.assign(new Error("NO_SPEECH_SERVICE"), { code: "NO_SPEECH_SERVICE" });
  },
  async stopSpeech() {},
  async openAppSettings() {},
  async consumeSharedAttachments() {
    return { items: [] };
  },
  async persistAttachment() {
    throw new Error("native-only");
  },
  async deleteAttachment() {},
  async openAttachment() {},
  async pinShortcut() {
    return { supported: false };
  },
  async isSecureKeyStoreAvailable() {
    return { available: false };
  },
  async loadSecureKeys() {
    return { keys: {} };
  },
  async saveSecureKeys() {},
  async clearSecureKeys() {},
  async addListener() {
    return { remove: async () => {} };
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

export function nativeFileSrc(uri: string | undefined): string {
  if (!uri) return "";
  try {
    return Capacitor.convertFileSrc(uri);
  } catch {
    return uri;
  }
}
