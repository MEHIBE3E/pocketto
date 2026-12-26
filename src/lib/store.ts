import { create } from "zustand";
import { persist } from "zustand/middleware";
import { resolveWhen } from "@/lib/commands";
import { DEFAULT_BOTS } from "@/lib/bots";
import { dict, isLocale, LOCALE_META, type Locale } from "@/lib/i18n";
import { DEFAULT_XAI_MODEL } from "@/lib/models";
import { SAMPLE_APPS } from "@/lib/sample-apps";
import type { PocketBackupData } from "@/lib/backup";
import { parseProviders, stripBackupKeys } from "@/lib/backup";
import {
  applyKeysToProviders,
  clearSecureKeys,
  getKeyStorageMode,
  hasAnyApiKey,
  keysFromProviders,
  loadSecureKeys,
  migrateAndroidKeysFromLocalStorage,
  saveSecureKeys,
  setWebSessionOnly,
  shouldStripPersistedApiKeys,
  snapshotLegacyLocalStorageKeys,
} from "@/lib/secure-keys";
import {
  cancelReminderNotification,
  reconcileRemindersFromNative,
  reconcileShortcutsFromNative,
  scheduleReminderNotification,
  syncNativeReminders,
} from "@/lib/notifications";
import { reminderNotifyId } from "@/lib/native-reminders";
import { parseNoteAttachments, persistableNotes } from "@/lib/note-attachments";
import { isAndroidNative } from "@/lib/pocketto-native";
import { deleteNativeAttachment } from "@/lib/share-intake";
import { DEFAULT_MODELS, defaultProviders, PROVIDER_IDS } from "@/lib/providers";
import { nextReminderAt } from "@/lib/reminders";
import { DEFAULT_VOICE_PREFS } from "@/lib/voice";
import type {
  AccentId,
  AiProviderId,
  AutoPrefs,
  Bot,
  CalEvent,
  Caps,
  Chat,
  ChatMessage,
  MiniApp,
  Note,
  OsChoice,
  PocketAttachment,
  PocketTab,
  ProviderConfig,
  ProvidersState,
  Reminder,
  ReminderRepeat,
  Shortcut,
  ShortcutDraftBody,
  SiriEntry,
  ThemeMode,
  ViewId,
  VoicePrefs,
} from "@/lib/types";
import { parseBackupShortcuts, validateShortcutDraft } from "@/lib/shortcuts";

type Persisted = {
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
  apiKeysSessionOnly: boolean;
};

type PocketState = Persisted & {
  notice: string | null;
  returnTo: string | null;
  createChat: (botId?: string | null) => string;
  openBotChat: (botId: string | null) => void;
  appendMessage: (chatId: string, message: Omit<ChatMessage, "id" | "createdAt">) => string;
  patchMessage: (chatId: string, messageId: string, patch: Partial<ChatMessage>) => void;
  setActive: (id: string | null) => void;
  deleteChat: (id: string) => void;
  renameChat: (id: string, title: string) => void;
  pinChat: (id: string, pinned?: boolean) => void;
  setView: (view: ViewId) => void;
  setPocketTab: (pocketTab: PocketTab) => void;
  setOpenApp: (id: string | null) => void;
  setOs: (osChoice: OsChoice) => void;
  addBot: (bot: Omit<Bot, "id" | "builtin">) => void;
  updateBot: (id: string, patch: Partial<Omit<Bot, "id" | "builtin">>) => void;
  removeBot: (id: string) => void;
  importBot: (raw: unknown) => boolean;
  addReminder: (title: string, when: string, at?: string | null, repeat?: ReminderRepeat) => void;
  toggleReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  rescheduleReminder: (id: string, at: string, when: string) => void;
  updateReminder: (id: string, patch: Partial<Pick<Reminder, "title" | "when" | "at" | "repeat" | "done">>) => void;
  addNote: (title: string, body: string, attachments?: PocketAttachment[]) => void;
  updateNote: (id: string, title: string, body: string) => void;
  deleteNote: (id: string) => void;
  removeNoteAttachment: (noteId: string, attachmentId: string) => void;
  pendingShares: PocketAttachment[];
  composerAttachments: PocketAttachment[];
  setPendingShares: (pendingShares: PocketAttachment[]) => void;
  setComposerAttachments: (composerAttachments: PocketAttachment[]) => void;
  addEvent: (title: string, date: string, time: string) => void;
  deleteEvent: (id: string) => void;
  deleteApp: (id: string) => void;
  togglePin: (id: string) => void;
  setCap: (key: keyof Caps, value: boolean) => void;
  setAuto: (key: keyof AutoPrefs, value: boolean) => void;
  pushSiri: (phrase: string, summary: string, extra?: { shortcutId?: string; ok?: boolean }) => void;
  addShortcut: (draft: ShortcutDraftBody) => string | null;
  updateShortcut: (id: string, patch: Partial<ShortcutDraftBody>) => boolean;
  deleteShortcut: (id: string) => void;
  toggleShortcut: (id: string, enabled?: boolean) => void;
  recordShortcutRun: (id: string, ok: boolean) => void;
  setNotice: (notice: string | null) => void;
  setReturnTo: (returnTo: string | null) => void;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentId) => void;
  setDefaultBotId: (defaultBotId: string | null) => void;
  setXaiApiKey: (xaiApiKey: string) => void;
  setXaiModel: (xaiModel: string) => void;
  setActiveProvider: (activeProvider: AiProviderId) => void;
  setProvider: (id: AiProviderId, patch: Partial<Omit<ProviderConfig, "id">>) => void;
  setProviderKey: (id: AiProviderId, apiKey: string) => void;
  setProviderModel: (id: AiProviderId, model: string) => void;
  setProviderBaseUrl: (id: AiProviderId, baseUrl: string) => void;
  setBackupIncludeKeys: (backupIncludeKeys: boolean) => void;
  setApiKeysSessionOnly: (apiKeysSessionOnly: boolean) => void;
  setVoicePrefs: (patch: Partial<VoicePrefs>) => void;
  setOnboardingDone: (onboardingDone: boolean) => void;
  saveAppData: (appId: string, key: string, value: unknown) => void;
  restoreSamples: () => void;
  resetLocal: () => void;
  exportBackup: () => PocketBackupData;
  importBackup: (data: PocketBackupData) => void;
  markNotified: (keys: string[]) => void;
};

const emptyCaps: Caps = { reminders: true, notes: true, calendar: true, miniapps: true };
const emptyAuto: AutoPrefs = { notify: false, morning: true };

function fresh(): Persisted {
  const providers = defaultProviders();
  return {
    chats: [],
    activeChatId: null,
    bots: DEFAULT_BOTS,
    reminders: [],
    shortcuts: [],
    notes: [],
    events: [],
    apps: SAMPLE_APPS,
    appData: {},
    caps: emptyCaps,
    view: "chat",
    pocketTab: "reminders",
    openAppId: null,
    osChoice: null,
    auto: emptyAuto,
    siriLog: [],
    briefDay: "",
    notified: [],
    locale: "en",
    theme: "system",
    accent: "coral",
    defaultBotId: null,
    xaiApiKey: "",
    xaiModel: DEFAULT_XAI_MODEL,
    providers,
    activeProvider: "xai",
    voice: { ...DEFAULT_VOICE_PREFS },
    onboardingDone: false,
    backupIncludeKeys: false,
    apiKeysSessionOnly: false,
  };
}

function isTheme(value: unknown): value is ThemeMode {
  return value === "system" || value === "light" || value === "dark";
}

function isAccent(value: unknown): value is AccentId {
  return value === "coral" || value === "ocean" || value === "forest" || value === "violet" || value === "slate";
}

function isProviderId(value: unknown): value is AiProviderId {
  return typeof value === "string" && (PROVIDER_IDS as string[]).includes(value);
}

function untitled(title: string): boolean {
  const value = title.trim();
  return value.length === 0 || value === "Nový rozhovor" || value === "New chat";
}

function mergeBots(saved: Bot[] | undefined): Bot[] {
  const list = saved?.length ? saved : [];
  const ids = new Set(list.map((bot) => bot.id));
  const missing = DEFAULT_BOTS.filter((bot) => !ids.has(bot.id));
  return [...missing, ...list];
}

function asBotPatch(raw: unknown): Omit<Bot, "id" | "builtin"> | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const nested = row.bot && typeof row.bot === "object" ? (row.bot as Record<string, unknown>) : row;
  const name = typeof nested.name === "string" ? nested.name.trim().slice(0, 32) : "";
  const brief = typeof nested.brief === "string" ? nested.brief.trim().slice(0, 4000) : "";
  if (!name) return null;
  const provider = isProviderId(nested.provider) ? nested.provider : nested.provider === null ? null : undefined;
  return {
    name,
    role: typeof nested.role === "string" ? nested.role.trim().slice(0, 32) : "",
    brief,
    emoji: typeof nested.emoji === "string" ? nested.emoji.trim().slice(0, 8) : undefined,
    color: typeof nested.color === "string" ? nested.color.trim().slice(0, 24) : undefined,
    provider: provider === undefined ? undefined : provider,
    model: typeof nested.model === "string" ? nested.model.trim().slice(0, 80) : nested.model === null ? null : undefined,
  };
}

function reminderFromState(id: string): Reminder | undefined {
  return usePocket.getState().reminders.find((item) => item.id === id);
}

function withNotifyIds(reminders: Reminder[]): Reminder[] {
  let changed = false;
  const next = reminders.map((item) => {
    const notifyId = reminderNotifyId(item);
    if (item.notifyId === notifyId) return item;
    changed = true;
    return { ...item, notifyId };
  });
  return changed ? next : reminders;
}

function syncAndroidReminders() {
  const state = usePocket.getState();
  const reminders = withNotifyIds(state.reminders);
  if (reminders !== state.reminders) usePocket.setState({ reminders });
  void syncNativeReminders(reminders, state.auto.notify, state.shortcuts);
}

function syncReminderNotification(reminder: Reminder | undefined) {
  if (isAndroidNative()) {
    syncAndroidReminders();
    return;
  }
  if (!reminder) return;
  const state = usePocket.getState();
  void (async () => {
    if (!state.auto.notify || reminder.done) {
      await cancelReminderNotification(reminder.notifyId);
      return;
    }
    const notifyId = await scheduleReminderNotification(reminder, dict(state.locale).reminders.notifyBody);
    if (notifyId && notifyId !== reminder.notifyId) {
      usePocket.setState((current) => ({
        reminders: current.reminders.map((item) => (item.id === reminder.id ? { ...item, notifyId } : item)),
      }));
    }
  })();
}

const STORAGE_KEY = "pocketto";
const LEGACY_STORAGE_KEY = "kapsa";

function migrateLegacyStorage() {
  if (typeof localStorage === "undefined") return;
  try {
    if (localStorage.getItem(STORAGE_KEY)) return;
    const previous = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!previous) return;
    localStorage.setItem(STORAGE_KEY, previous);
  } catch {
    /* private mode or a full disk; the new key stays empty */
  }
}

migrateLegacyStorage();
snapshotLegacyLocalStorageKeys();

let persistApiKeysStripped = false;

function persistableProviders(state: Pick<Persisted, "providers" | "xaiApiKey">) {
  if (!(persistApiKeysStripped && shouldStripPersistedApiKeys())) {
    return { providers: state.providers, xaiApiKey: state.xaiApiKey };
  }
  const providers = parseProviders(state.providers);
  for (const id of PROVIDER_IDS) {
    providers[id] = { ...providers[id], apiKey: "" };
  }
  return { providers, xaiApiKey: "" };
}

function persistApiKeysFromState() {
  const state = usePocket.getState();
  void saveSecureKeys(keysFromProviders(state.providers, state.xaiApiKey));
}

export const usePocket = create<PocketState>()(
  persist(
    (set, get) => ({
      ...fresh(),
      notice: null,
      returnTo: null,
      pendingShares: [],
      composerAttachments: [],
      createChat: (botId) => {
        const id = crypto.randomUUID();
        const resolved = botId === undefined ? get().defaultBotId : botId;
        const chat: Chat = {
          id,
          title: "",
          botId: resolved,
          messages: [],
          updatedAt: Date.now(),
          pinned: false,
        };
        set((state) => ({ chats: [chat, ...state.chats], activeChatId: id }));
        return id;
      },
      openBotChat: (botId) => {
        const existing = get().chats.find((chat) => chat.botId === botId);
        if (existing) {
          set({ activeChatId: existing.id, view: "chat" });
          return;
        }
        const id = crypto.randomUUID();
        set((state) => ({
          chats: [
            {
              id,
              title: "",
              botId,
              messages: [],
              updatedAt: Date.now(),
              pinned: false,
            },
            ...state.chats,
          ],
          activeChatId: id,
          view: "chat",
        }));
      },
      appendMessage: (chatId, message) => {
        const id = crypto.randomUUID();
        const full: ChatMessage = { ...message, id, createdAt: Date.now() };
        set((state) => ({
          chats: state.chats.map((chat) => {
            if (chat.id !== chatId) return chat;
            const fromText = message.role === "user" ? message.content.trim().slice(0, 48) : "";
            const fromFile = message.role === "user" ? message.attachments?.[0]?.name ?? "" : "";
            const title = untitled(chat.title) && message.role === "user" ? fromText || fromFile : chat.title;
            return {
              ...chat,
              title: title || chat.title,
              messages: [...chat.messages, full],
              updatedAt: Date.now(),
            };
          }),
        }));
        return id;
      },
      patchMessage: (chatId, messageId, patch) =>
        set((state) => ({
          chats: state.chats.map((chat) =>
            chat.id !== chatId
              ? chat
              : {
                  ...chat,
                  messages: chat.messages.map((message) =>
                    message.id === messageId ? { ...message, ...patch } : message,
                  ),
                  updatedAt: Date.now(),
                },
          ),
        })),
      setActive: (id) => set({ activeChatId: id }),
      deleteChat: (id) =>
        set((state) => ({
          chats: state.chats.filter((chat) => chat.id !== id),
          activeChatId: state.activeChatId === id ? null : state.activeChatId,
        })),
      renameChat: (id, title) =>
        set((state) => ({
          chats: state.chats.map((chat) =>
            chat.id === id ? { ...chat, title: title.trim().slice(0, 80), updatedAt: Date.now() } : chat,
          ),
        })),
      pinChat: (id, pinned) =>
        set((state) => ({
          chats: state.chats.map((chat) =>
            chat.id === id ? { ...chat, pinned: pinned ?? !chat.pinned, updatedAt: Date.now() } : chat,
          ),
        })),
      setView: (view) => set({ view }),
      setPocketTab: (pocketTab) => set({ pocketTab }),
      setOpenApp: (id) => set({ openAppId: id, view: id ? "apps" : get().view }),
      setOs: (osChoice) => set({ osChoice }),
      addBot: (bot) =>
        set((state) => ({
          bots: [
            ...state.bots,
            {
              id: crypto.randomUUID(),
              name: bot.name.trim().slice(0, 32),
              role: bot.role.trim().slice(0, 32) || dict(get().locale).defaults.customRole,
              brief: bot.brief.trim().slice(0, 4000),
              builtin: false,
              emoji: bot.emoji?.trim().slice(0, 8),
              color: bot.color?.trim().slice(0, 24),
              provider: bot.provider ?? null,
              model: bot.model ?? null,
            },
          ],
        })),
      updateBot: (id, patch) =>
        set((state) => ({
          bots: state.bots.map((bot) => {
            if (bot.id !== id) return bot;
            return {
              ...bot,
              name: patch.name !== undefined ? patch.name.trim().slice(0, 32) || bot.name : bot.name,
              role: patch.role !== undefined ? patch.role.trim().slice(0, 32) : bot.role,
              brief: patch.brief !== undefined ? patch.brief.trim().slice(0, 4000) : bot.brief,
              emoji: patch.emoji !== undefined ? patch.emoji.trim().slice(0, 8) : bot.emoji,
              color: patch.color !== undefined ? patch.color.trim().slice(0, 24) : bot.color,
              provider: patch.provider !== undefined ? patch.provider : bot.provider,
              model: patch.model !== undefined ? (patch.model ? patch.model.trim().slice(0, 80) : null) : bot.model,
            };
          }),
        })),
      removeBot: (id) =>
        set((state) => ({
          bots: state.bots.filter((bot) => bot.builtin || bot.id !== id),
        })),
      importBot: (raw) => {
        const parsed = asBotPatch(raw);
        if (!parsed) return false;
        get().addBot(parsed);
        return true;
      },
      addReminder: (title, when, at, repeat = "none") => {
        const reminder: Reminder = {
          id: crypto.randomUUID(),
          title: title.trim().slice(0, 140),
          when: when.trim().slice(0, 80),
          at: at === undefined ? (resolveWhen(when)?.toISOString() ?? null) : at,
          done: false,
          repeat,
        };
        set((state) => ({
          reminders: [reminder, ...state.reminders].slice(0, 100),
        }));
        syncReminderNotification(reminder);
      },
      toggleReminder: (id) => {
        set((state) => ({
          reminders: state.reminders.map((item) => {
            if (item.id !== id) return item;
            const done = !item.done;
            if (!done || !item.repeat || item.repeat === "none" || !item.at) {
              return { ...item, done };
            }
            const next = nextReminderAt(item.at, item.repeat);
            if (!next) return { ...item, done };
            const label = new Date(next).toLocaleString(LOCALE_META[get().locale].intl, {
              day: "numeric",
              month: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            return { ...item, done: false, at: next, when: label };
          }),
        }));
        const reminder = reminderFromState(id);
        if (reminder?.done) {
          void cancelReminderNotification(reminder.notifyId);
        } else {
          syncReminderNotification(reminder);
        }
      },
      deleteReminder: (id) => {
        const existing = reminderFromState(id);
        if (existing) void cancelReminderNotification(existing.notifyId);
        set((state) => ({ reminders: state.reminders.filter((item) => item.id !== id) }));
        if (isAndroidNative()) syncAndroidReminders();
      },
      rescheduleReminder: (id, at, when) => {
        set((state) => ({
          reminders: state.reminders.map((item) => (item.id === id ? { ...item, at, when, done: false } : item)),
        }));
        syncReminderNotification(reminderFromState(id));
      },
      updateReminder: (id, patch) => {
        set((state) => ({
          reminders: state.reminders.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        }));
        syncReminderNotification(reminderFromState(id));
      },
      addNote: (title, body, attachments) =>
        set((state) => ({
          notes: [
            {
              id: crypto.randomUUID(),
              title: title.trim().slice(0, 120) || dict(get().locale).defaults.note,
              body: body.trim().slice(0, 8000),
              updatedAt: Date.now(),
              attachments: attachments?.length ? attachments : undefined,
            },
            ...state.notes,
          ].slice(0, 80),
        })),
      updateNote: (id, title, body) =>
        set((state) => ({
          notes: state.notes.map((note) =>
            note.id === id
              ? { ...note, title: title.trim().slice(0, 120), body: body.trim().slice(0, 8000), updatedAt: Date.now() }
              : note,
          ),
        })),
      deleteNote: (id) => {
        const existing = get().notes.find((note) => note.id === id);
        for (const attachment of existing?.attachments ?? []) {
          void deleteNativeAttachment(attachment.uri);
        }
        set((state) => ({ notes: state.notes.filter((note) => note.id !== id) }));
      },
      removeNoteAttachment: (noteId, attachmentId) => {
        const note = get().notes.find((item) => item.id === noteId);
        const attachment = note?.attachments?.find((item) => item.id === attachmentId);
        if (attachment) void deleteNativeAttachment(attachment.uri);
        set((state) => ({
          notes: state.notes.map((item) =>
            item.id === noteId
              ? { ...item, attachments: (item.attachments ?? []).filter((row) => row.id !== attachmentId), updatedAt: Date.now() }
              : item,
          ),
        }));
      },
      setPendingShares: (pendingShares) => set({ pendingShares }),
      setComposerAttachments: (composerAttachments) => set({ composerAttachments }),
      addEvent: (title, date, time) =>
        set((state) => ({
          events: [
            ...state.events,
            {
              id: crypto.randomUUID(),
              title: title.trim().slice(0, 140),
              date: date.trim().slice(0, 32),
              time: time.trim().slice(0, 16),
            },
          ]
            .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
            .slice(0, 100),
        })),
      deleteEvent: (id) => set((state) => ({ events: state.events.filter((event) => event.id !== id) })),
      deleteApp: (id) =>
        set((state) => ({
          apps: state.apps.filter((app) => app.id !== id),
          openAppId: state.openAppId === id ? null : state.openAppId,
        })),
      togglePin: (id) =>
        set((state) => ({
          apps: state.apps.map((app) => (app.id === id ? { ...app, pinned: !app.pinned } : app)),
        })),
      setCap: (key, value) => set((state) => ({ caps: { ...state.caps, [key]: value } })),
      setAuto: (key, value) => {
        set((state) => ({ auto: { ...state.auto, [key]: value } }));
        if (key !== "notify") return;
        if (isAndroidNative()) {
          syncAndroidReminders();
          return;
        }
        const reminders = get().reminders;
        if (value) {
          for (const reminder of reminders) syncReminderNotification(reminder);
        } else {
          for (const reminder of reminders) void cancelReminderNotification(reminder.notifyId);
        }
      },
      pushSiri: (phrase, summary, extra) =>
        set((state) => ({
          siriLog: [
            {
              id: crypto.randomUUID(),
              at: Date.now(),
              phrase: phrase.trim().slice(0, 180),
              summary: summary.trim().slice(0, 180),
              shortcutId: extra?.shortcutId,
              ok: extra?.ok,
            },
            ...state.siriLog,
          ].slice(0, 12),
        })),
      addShortcut: (draft) => {
        const parsed = validateShortcutDraft(draft);
        if (!parsed.ok) return null;
        const id = crypto.randomUUID();
        const now = Date.now();
        set((state) => ({
          shortcuts: [{ id, ...parsed.draft, createdAt: now, updatedAt: now }, ...state.shortcuts].slice(0, 40),
        }));
        if (isAndroidNative()) syncAndroidReminders();
        return id;
      },
      updateShortcut: (id, patch) => {
        const current = get().shortcuts.find((item) => item.id === id);
        if (!current) return false;
        const parsed = validateShortcutDraft({ ...current, ...patch });
        if (!parsed.ok) return false;
        set((state) => ({
          shortcuts: state.shortcuts.map((item) =>
            item.id === id ? { ...item, ...parsed.draft, updatedAt: Date.now() } : item,
          ),
        }));
        if (isAndroidNative()) syncAndroidReminders();
        return true;
      },
      deleteShortcut: (id) => {
        set((state) => ({ shortcuts: state.shortcuts.filter((item) => item.id !== id) }));
        if (isAndroidNative()) syncAndroidReminders();
      },
      toggleShortcut: (id, enabled) => {
        set((state) => ({
          shortcuts: state.shortcuts.map((item) =>
            item.id === id ? { ...item, enabled: enabled ?? !item.enabled, updatedAt: Date.now() } : item,
          ),
        }));
        if (isAndroidNative()) syncAndroidReminders();
      },
      recordShortcutRun: (id, ok) =>
        set((state) => ({
          shortcuts: state.shortcuts.map((item) =>
            item.id === id ? { ...item, lastRunAt: Date.now(), lastRunOk: ok } : item,
          ),
        })),
      setNotice: (notice) => set({ notice }),
      setReturnTo: (returnTo) => set({ returnTo }),
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setDefaultBotId: (defaultBotId) => set({ defaultBotId }),
      setXaiApiKey: (xaiApiKey) => {
        const value = xaiApiKey.trim().slice(0, 200);
        set((state) => ({
          xaiApiKey: value,
          providers: {
            ...state.providers,
            xai: { ...state.providers.xai, apiKey: value },
          },
        }));
        persistApiKeysFromState();
      },
      setXaiModel: (xaiModel) => {
        const value = xaiModel.trim().slice(0, 80) || DEFAULT_XAI_MODEL;
        set((state) => ({
          xaiModel: value,
          providers: {
            ...state.providers,
            xai: { ...state.providers.xai, model: value },
          },
        }));
      },
      setActiveProvider: (activeProvider) => set({ activeProvider }),
      setProvider: (id, patch) => {
        set((state) => {
          const current = state.providers[id] ?? { id, apiKey: "", model: DEFAULT_MODELS[id] };
          const next: ProviderConfig = {
            ...current,
            ...patch,
            id,
            apiKey: patch.apiKey !== undefined ? patch.apiKey.trim().slice(0, 400) : current.apiKey,
            model: patch.model !== undefined ? patch.model.trim().slice(0, 80) || DEFAULT_MODELS[id] : current.model,
            baseUrl: patch.baseUrl !== undefined ? patch.baseUrl.trim().replace(/\/$/, "") : current.baseUrl,
          };
          return {
            providers: { ...state.providers, [id]: next },
            ...(id === "xai"
              ? {
                  xaiApiKey: next.apiKey.slice(0, 200),
                  xaiModel: next.model,
                }
              : {}),
          };
        });
        persistApiKeysFromState();
      },
      setProviderKey: (id, apiKey) => get().setProvider(id, { apiKey }),
      setProviderModel: (id, model) => get().setProvider(id, { model }),
      setProviderBaseUrl: (id, baseUrl) => get().setProvider(id, { baseUrl }),
      setBackupIncludeKeys: (backupIncludeKeys) => set({ backupIncludeKeys }),
      setApiKeysSessionOnly: (apiKeysSessionOnly) => {
        if (getKeyStorageMode() === "android-keystore") return;
        persistApiKeysFromState();
        setWebSessionOnly(apiKeysSessionOnly);
        persistApiKeysStripped = apiKeysSessionOnly;
        set({ apiKeysSessionOnly });
      },
      setVoicePrefs: (patch) => set((state) => ({ voice: { ...state.voice, ...patch } })),
      setOnboardingDone: (onboardingDone) => set({ onboardingDone }),
      saveAppData: (appId, key, value) =>
        set((state) => ({
          appData: {
            ...state.appData,
            [appId]: { ...state.appData[appId], [key]: value },
          },
        })),
      restoreSamples: () =>
        set((state) => {
          const ids = new Set(state.apps.map((app) => app.id));
          const missing = SAMPLE_APPS.filter((app) => !ids.has(app.id));
          return { apps: [...state.apps, ...missing] };
        }),
      resetLocal: () => {
        set((state) => ({
          ...fresh(),
          locale: state.locale,
          theme: state.theme,
          accent: state.accent,
          notice: null,
          returnTo: null,
        }));
        if (isAndroidNative()) syncAndroidReminders();
        void clearSecureKeys();
      },
      exportBackup: () => {
        const state = get();
        const data: PocketBackupData = {
          chats: state.chats,
          activeChatId: state.activeChatId,
          bots: state.bots,
          reminders: state.reminders,
          shortcuts: state.shortcuts,
          notes: persistableNotes(state.notes),
          events: state.events,
          apps: state.apps,
          appData: state.appData,
          caps: state.caps,
          view: state.view,
          pocketTab: state.pocketTab,
          openAppId: state.openAppId,
          osChoice: state.osChoice,
          auto: state.auto,
          siriLog: state.siriLog,
          briefDay: state.briefDay,
          notified: state.notified,
          locale: state.locale,
          theme: state.theme,
          accent: state.accent,
          defaultBotId: state.defaultBotId,
          xaiApiKey: state.xaiApiKey,
          xaiModel: state.xaiModel,
          providers: state.providers,
          activeProvider: state.activeProvider,
          voice: state.voice,
          onboardingDone: state.onboardingDone,
          backupIncludeKeys: state.backupIncludeKeys,
        };
        return stripBackupKeys(data);
      },
      importBackup: (data) => {
        const providers = parseProviders(data.providers, data.xaiApiKey, data.xaiModel);
        set((state) => ({
          ...state,
          ...data,
          providers,
          xaiApiKey: providers.xai.apiKey,
          xaiModel: providers.xai.model || DEFAULT_XAI_MODEL,
          activeProvider: isProviderId(data.activeProvider) ? data.activeProvider : state.activeProvider,
          bots: mergeBots(data.bots),
          caps: { ...emptyCaps, ...data.caps },
          auto: { ...emptyAuto, ...data.auto },
          voice: { ...DEFAULT_VOICE_PREFS, ...data.voice },
          accent: isAccent(data.accent) ? data.accent : state.accent,
          onboardingDone: Boolean(data.onboardingDone || state.onboardingDone),
          backupIncludeKeys: Boolean(data.backupIncludeKeys),
          notice: null,
          returnTo: null,
        }));
        persistApiKeysFromState();
        const next = get();
        if (isAndroidNative()) {
          syncAndroidReminders();
        } else if (next.auto.notify) {
          for (const reminder of next.reminders) syncReminderNotification(reminder);
        }
      },
      markNotified: (keys) =>
        set((state) => ({ notified: [...state.notified, ...keys].slice(-400) })),
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({
        chats: state.chats,
        activeChatId: state.activeChatId,
        bots: state.bots,
        reminders: state.reminders,
        shortcuts: state.shortcuts,
        notes: persistableNotes(state.notes),
        events: state.events,
        apps: state.apps,
        appData: state.appData,
        caps: state.caps,
        view: state.view,
        pocketTab: state.pocketTab,
        openAppId: state.openAppId,
        osChoice: state.osChoice,
        auto: state.auto,
        siriLog: state.siriLog,
        briefDay: state.briefDay,
        notified: state.notified,
        locale: state.locale,
        theme: state.theme,
        accent: state.accent,
        defaultBotId: state.defaultBotId,
        ...persistableProviders(state),
        xaiModel: state.xaiModel,
        activeProvider: state.activeProvider,
        voice: state.voice,
        onboardingDone: state.onboardingDone,
        backupIncludeKeys: state.backupIncludeKeys,
        apiKeysSessionOnly: state.apiKeysSessionOnly,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Persisted>;
        const providers = parseProviders(saved.providers, saved.xaiApiKey, saved.xaiModel);
        return {
          ...current,
          ...saved,
          bots: mergeBots(saved.bots),
          caps: { ...emptyCaps, ...saved.caps },
          auto: { ...emptyAuto, ...saved.auto },
          voice: { ...DEFAULT_VOICE_PREFS, ...saved.voice },
          apps: saved.apps ?? current.apps,
          siriLog: saved.siriLog ?? [],
          notified: saved.notified ?? [],
          pocketTab: saved.pocketTab ?? "reminders",
          briefDay: saved.briefDay ?? "",
          locale: isLocale(saved.locale) ? saved.locale : "en",
          theme: isTheme(saved.theme) ? saved.theme : "system",
          accent: isAccent(saved.accent) ? saved.accent : "coral",
          defaultBotId: typeof saved.defaultBotId === "string" || saved.defaultBotId === null ? saved.defaultBotId : null,
          providers,
          activeProvider: isProviderId(saved.activeProvider) ? saved.activeProvider : "xai",
          xaiApiKey: providers.xai.apiKey,
          xaiModel: providers.xai.model || DEFAULT_XAI_MODEL,
          backupIncludeKeys: Boolean(saved.backupIncludeKeys),
          apiKeysSessionOnly: Boolean(saved.apiKeysSessionOnly),
          onboardingDone: Boolean(saved.onboardingDone),
          shortcuts: parseBackupShortcuts(saved.shortcuts),
          reminders: (saved.reminders ?? current.reminders).map((item) => ({
            ...item,
            repeat: item.repeat ?? "none",
            notifyId: item.notifyId && item.notifyId > 0 ? item.notifyId : reminderNotifyId(item),
          })),
          notes: persistableNotes(
            (saved.notes ?? current.notes).map((note) => ({
              ...note,
              attachments: parseNoteAttachments(note.attachments),
            })),
          ),
          chats: (saved.chats ?? current.chats).map((chat) => ({
            ...chat,
            pinned: Boolean(chat.pinned),
          })),
        };
      },
    },
  ),
);

type RunState = {
  busyChatId: string | null;
  setBusy: (id: string | null) => void;
};

export const useRun = create<RunState>((set) => ({
  busyChatId: null,
  setBusy: (busyChatId) => set({ busyChatId }),
}));

let activeController: AbortController | null = null;

export function beginTurn() {
  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;
  return controller;
}

export function stopTurn() {
  activeController?.abort();
  activeController = null;
  useRun.getState().setBusy(null);
}

export function resyncReminderNotifications() {
  if (isAndroidNative()) {
    syncAndroidReminders();
    return;
  }
  for (const reminder of usePocket.getState().reminders) {
    syncReminderNotification(reminder);
  }
}

export async function hydrateSecureApiKeys() {
  if (typeof window === "undefined") return;
  const mode = getKeyStorageMode();
  if (mode === "android-keystore") {
    const migrated = await migrateAndroidKeysFromLocalStorage();
    const keys = hasAnyApiKey(migrated.keys) ? migrated.keys : await loadSecureKeys();
    persistApiKeysStripped = true;
    usePocket.setState((state) => ({
      providers: applyKeysToProviders(state.providers, keys),
      xaiApiKey: keys.xai,
    }));
    return;
  }
  if (mode === "web-session" || usePocket.getState().apiKeysSessionOnly) {
    if (!usePocket.getState().apiKeysSessionOnly) {
      usePocket.getState().setApiKeysSessionOnly(true);
    } else {
      setWebSessionOnly(true);
    }
    persistApiKeysStripped = true;
    const keys = await loadSecureKeys();
    usePocket.setState((state) => ({
      providers: applyKeysToProviders(state.providers, keys),
      xaiApiKey: keys.xai,
      apiKeysSessionOnly: true,
    }));
  }
}

export async function hydrateNativeReminders() {
  if (!isAndroidNative()) return;
  const current = usePocket.getState().reminders;
  const reconciled = await reconcileRemindersFromNative(current);
  if (reconciled !== current) usePocket.setState({ reminders: reconciled });
  const shortcuts = usePocket.getState().shortcuts;
  const nextShortcuts = await reconcileShortcutsFromNative(shortcuts);
  if (nextShortcuts !== shortcuts) usePocket.setState({ shortcuts: nextShortcuts });
  syncAndroidReminders();
}
