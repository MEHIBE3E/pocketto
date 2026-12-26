import { isLocale, type Locale } from "@/lib/i18n";
import { DEFAULT_XAI_MODEL } from "@/lib/models";
import { DEFAULT_MODELS, defaultProviders, migrateGeminiModel, PROVIDER_IDS } from "@/lib/providers";
import { parseNoteAttachments, persistableNotes } from "@/lib/note-attachments";
import { parseBackupShortcuts } from "@/lib/shortcuts";
import { DEFAULT_VOICE_PREFS } from "@/lib/voice";
import type {
  AccentId,
  AiProviderId,
  AutoPrefs,
  Bot,
  CalEvent,
  Caps,
  Chat,
  MiniApp,
  Note,
  OsChoice,
  PocketTab,
  ProviderConfig,
  ProvidersState,
  Reminder,
  ReminderRepeat,
  Shortcut,
  SiriEntry,
  ThemeMode,
  ViewId,
  VoicePrefs,
} from "@/lib/types";

export const BACKUP_VERSION = 2;

export type PocketBackupData = {
  chats: Chat[];
  activeChatId: string | null;
  bots: Bot[];
  reminders: Reminder[];
  shortcuts: Shortcut[];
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
  accent: AccentId;
  defaultBotId: string | null;
  xaiApiKey: string;
  xaiModel: string;
  providers: ProvidersState;
  activeProvider: AiProviderId;
  voice: VoicePrefs;
  onboardingDone: boolean;
  backupIncludeKeys: boolean;
};

export type PocketBackup = {
  version: number;
  exportedAt: string;
  data: PocketBackupData;
};

const VIEWS = new Set(["chat", "bots", "apps", "pocket", "voice", "reminders"]);
const TABS = new Set(["reminders", "notes", "calendar", "caps", "siri"]);
const THEMES = new Set(["system", "light", "dark"]);
const ACCENTS = new Set(["coral", "ocean", "forest", "violet", "slate"]);
const REPEATS = new Set(["none", "daily", "weekly", "weekdays"]);
const PROVIDERS = new Set<string>(PROVIDER_IDS);

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function cleanRepeat(value: unknown): ReminderRepeat {
  return typeof value === "string" && REPEATS.has(value) ? (value as ReminderRepeat) : "none";
}

function isProviderId(value: unknown): value is AiProviderId {
  return typeof value === "string" && PROVIDERS.has(value);
}

function parseVoice(value: unknown): VoicePrefs {
  const row = asRecord(value);
  const rate = typeof row.speechRate === "number" && Number.isFinite(row.speechRate) ? row.speechRate : DEFAULT_VOICE_PREFS.speechRate;
  return {
    handsFree: Boolean(row.handsFree),
    wakeEnabled: Boolean(row.wakeEnabled),
    ttsVoiceURI: typeof row.ttsVoiceURI === "string" ? row.ttsVoiceURI : "",
    speechRate: Math.min(1.6, Math.max(0.6, rate)),
  };
}

export function parseProviders(value: unknown, xaiApiKey = "", xaiModel = ""): ProvidersState {
  const base = defaultProviders();
  const incoming = asRecord(value);
  const next: ProvidersState = { ...base };
  for (const id of PROVIDER_IDS) {
    const row = asRecord(incoming[id]);
    const rawModel =
      typeof row.model === "string" && row.model.trim() ? row.model.trim().slice(0, 80) : DEFAULT_MODELS[id];
    const model = id === "gemini" ? migrateGeminiModel(rawModel) : rawModel;
    const config: ProviderConfig = {
      id,
      apiKey: typeof row.apiKey === "string" ? row.apiKey.slice(0, 400) : "",
      model,
    };
    if (id === "custom" || typeof row.baseUrl === "string") {
      config.baseUrl =
        typeof row.baseUrl === "string" && row.baseUrl.trim()
          ? row.baseUrl.trim().replace(/\/$/, "")
          : base.custom.baseUrl;
    }
    next[id] = config;
  }
  if (xaiApiKey.trim() && !next.xai.apiKey.trim()) {
    next.xai = { ...next.xai, apiKey: xaiApiKey.trim().slice(0, 200) };
  }
  if (xaiModel.trim()) {
    next.xai = { ...next.xai, model: xaiModel.trim().slice(0, 80) };
  }
  return next;
}

export function stripBackupKeys(data: PocketBackupData): PocketBackupData {
  const providers = parseProviders(data.providers);
  for (const id of PROVIDER_IDS) {
    providers[id] = { ...providers[id], apiKey: "" };
  }
  return {
    ...data,
    xaiApiKey: "",
    providers,
  };
}

export function buildBackup(state: PocketBackupData): PocketBackup {
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

export type BackupInspectResult =
  | { status: "ready"; data: PocketBackupData }
  | { status: "needs-password"; envelope: Record<string, unknown> };

export function isEncryptedBackupJson(parsed: unknown): boolean {
  const root = asRecord(parsed);
  return root.format === "pocketto-encrypted";
}

export function serializeBackup(backup: PocketBackup): string {
  return JSON.stringify(
    {
      version: backup.version,
      exportedAt: backup.exportedAt,
      data: stripBackupKeys(backup.data),
    },
    null,
    2,
  );
}

export function inspectBackup(raw: string): BackupInspectResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("invalid-json");
  }
  if (isEncryptedBackupJson(parsed)) {
    return { status: "needs-password", envelope: asRecord(parsed) };
  }
  return { status: "ready", data: parseBackup(raw) };
}

export function parseBackup(raw: string): PocketBackupData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("invalid-json");
  }
  if (isEncryptedBackupJson(parsed)) {
    throw new Error("encrypted-backup-needs-password");
  }
  const root = asRecord(parsed);
  const data = asRecord(root.data ?? root);
  const locale = data.locale;
  const theme = data.theme;
  const view = data.view;
  const pocketTab = data.pocketTab;
  const accent = data.accent;
  const xaiApiKey = typeof data.xaiApiKey === "string" ? data.xaiApiKey.slice(0, 200) : "";
  const xaiModel =
    typeof data.xaiModel === "string" && data.xaiModel.trim() ? data.xaiModel.trim().slice(0, 80) : DEFAULT_XAI_MODEL;
  const providers = parseProviders(data.providers, xaiApiKey, xaiModel);

  return {
    chats: asArray<Chat>(data.chats),
    activeChatId: typeof data.activeChatId === "string" ? data.activeChatId : null,
    bots: asArray<Bot>(data.bots),
    reminders: asArray<Reminder>(data.reminders).map((item) => ({
      ...item,
      repeat: cleanRepeat((item as Reminder).repeat),
    })),
    shortcuts: parseBackupShortcuts(data.shortcuts),
    notes: persistableNotes(
      asArray<Note>(data.notes).map((note) => ({
        ...note,
        attachments: parseNoteAttachments((note as Note).attachments),
      })),
    ),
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
    accent: typeof accent === "string" && ACCENTS.has(accent) ? (accent as AccentId) : "coral",
    defaultBotId: typeof data.defaultBotId === "string" || data.defaultBotId === null ? (data.defaultBotId as string | null) : null,
    xaiApiKey: providers.xai.apiKey,
    xaiModel: providers.xai.model || xaiModel,
    providers,
    activeProvider: isProviderId(data.activeProvider) ? data.activeProvider : "xai",
    voice: Object.keys(asRecord(data.voice)).length ? parseVoice(data.voice) : { ...DEFAULT_VOICE_PREFS },
    onboardingDone: Boolean(data.onboardingDone),
    backupIncludeKeys: Boolean(data.backupIncludeKeys),
  };
}

export function downloadBackup(backup: PocketBackup, filename = "pocketto-backup.json") {
  const blob = new Blob([serializeBackup(backup)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
