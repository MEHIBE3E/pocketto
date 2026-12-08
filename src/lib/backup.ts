import { isLocale, type Locale } from "@/lib/i18n";
import { DEFAULT_XAI_MODEL } from "@/lib/models";
import type {
  AutoPrefs,
  Bot,
  CalEvent,
  Caps,
  Chat,
  MiniApp,
  Note,
  OsChoice,
  PocketTab,
  Reminder,
  ReminderRepeat,
  SiriEntry,
  ThemeMode,
  ViewId,
} from "@/lib/types";

export const BACKUP_VERSION = 1;

export type PocketBackup = {
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: {
    chats: Chat[];
    activeChatId: string | null;
    bots: Bot[];
    reminders: Reminder[];
    notes: Note[];
    events: CalEvent[];
    apps: MiniApp[];
    appData: Record<string, Record<string, unknown>>;
    caps: Caps;
    view: ViewId;
    pocketTab: PocketTab;
    openAppId: string | null;
    osChoice: OsChoice;
    auto: AutoPrefs;
    siriLog: SiriEntry[];
    briefDay: string;
    notified: string[];
    locale: Locale;
    theme: ThemeMode;
    defaultBotId: string | null;
    xaiApiKey: string;
    xaiModel: string;
  };
};

const VIEWS = new Set(["chat", "bots", "apps", "pocket", "voice", "reminders"]);
const TABS = new Set(["reminders", "notes", "calendar", "caps", "siri"]);
const THEMES = new Set(["system", "light", "dark"]);
const REPEATS = new Set(["none", "daily", "weekly", "weekdays"]);

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function cleanRepeat(value: unknown): ReminderRepeat {
  return typeof value === "string" && REPEATS.has(value) ? (value as ReminderRepeat) : "none";
}

export function buildBackup(state: PocketBackup["data"]): PocketBackup {
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

export function parseBackup(raw: string): PocketBackup["data"] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("invalid-json");
  }
  const root = asRecord(parsed);
  const data = asRecord(root.data ?? root);
  const locale = data.locale;
  const theme = data.theme;
  const view = data.view;
  const pocketTab = data.pocketTab;

  return {
    chats: asArray<Chat>(data.chats),
    activeChatId: typeof data.activeChatId === "string" ? data.activeChatId : null,
    bots: asArray<Bot>(data.bots),
    reminders: asArray<Reminder>(data.reminders).map((item) => ({
      ...item,
      repeat: cleanRepeat((item as Reminder).repeat),
    })),
    notes: asArray<Note>(data.notes),
    events: asArray<CalEvent>(data.events),
    apps: asArray<MiniApp>(data.apps),
    appData: asRecord(data.appData) as Record<string, Record<string, unknown>>,
    caps: {
      reminders: Boolean(asRecord(data.caps).reminders ?? true),
      notes: Boolean(asRecord(data.caps).notes ?? true),
      calendar: Boolean(asRecord(data.caps).calendar ?? true),
      miniapps: Boolean(asRecord(data.caps).miniapps ?? true),
    },
    view: typeof view === "string" && VIEWS.has(view) ? (view as ViewId) : "chat",
    pocketTab: typeof pocketTab === "string" && TABS.has(pocketTab) ? (pocketTab as PocketTab) : "reminders",
    openAppId: typeof data.openAppId === "string" ? data.openAppId : null,
    osChoice: data.osChoice === "ios" || data.osChoice === "android" ? data.osChoice : null,
    auto: {
      notify: Boolean(asRecord(data.auto).notify),
      morning: Boolean(asRecord(data.auto).morning ?? true),
    },
    siriLog: asArray<SiriEntry>(data.siriLog),
    briefDay: typeof data.briefDay === "string" ? data.briefDay : "",
    notified: asArray<string>(data.notified).filter((item) => typeof item === "string"),
    locale: isLocale(locale) ? locale : "en",
    theme: typeof theme === "string" && THEMES.has(theme) ? (theme as ThemeMode) : "system",
    defaultBotId: typeof data.defaultBotId === "string" || data.defaultBotId === null ? (data.defaultBotId as string | null) : null,
    xaiApiKey: typeof data.xaiApiKey === "string" ? data.xaiApiKey.slice(0, 200) : "",
    xaiModel: typeof data.xaiModel === "string" && data.xaiModel.trim() ? data.xaiModel.trim().slice(0, 80) : DEFAULT_XAI_MODEL,
  };
}

export function downloadBackup(backup: PocketBackup, filename = "pocketto-backup.json") {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
