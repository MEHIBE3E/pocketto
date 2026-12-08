import { create } from "zustand";
import { persist } from "zustand/middleware";
import { resolveWhen } from "@/lib/commands";
import { DEFAULT_BOTS } from "@/lib/bots";
import { dict, isLocale, LOCALE_META, type Locale } from "@/lib/i18n";
import { DEFAULT_XAI_MODEL } from "@/lib/models";
import { SAMPLE_APPS } from "@/lib/sample-apps";
import type { PocketBackup } from "@/lib/backup";
import { nextReminderAt } from "@/lib/reminders";
import { DEFAULT_VOICE_PREFS } from "@/lib/voice";
import type {
  AccentId,
  AutoPrefs,
  Bot,
  CalEvent,
  Caps,
  Chat,
  ChatMessage,
  MiniApp,
  Note,
  OsChoice,
  PocketTab,
  Reminder,
  ReminderRepeat,
  SiriEntry,
  ThemeMode,
  ViewId,
  VoicePrefs,
} from "@/lib/types";

type Persisted = {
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
  accent: AccentId;
  defaultBotId: string | null;
  xaiApiKey: string;
  xaiModel: string;
  voice: VoicePrefs;
  onboardingDone: boolean;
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
  setView: (view: ViewId) => void;
  setPocketTab: (pocketTab: PocketTab) => void;
  setOpenApp: (id: string | null) => void;
  setOs: (osChoice: OsChoice) => void;
  addBot: (bot: Omit<Bot, "id" | "builtin">) => void;
  removeBot: (id: string) => void;
  addReminder: (title: string, when: string, at?: string | null, repeat?: ReminderRepeat) => void;
  toggleReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  rescheduleReminder: (id: string, at: string, when: string) => void;
  updateReminder: (id: string, patch: Partial<Pick<Reminder, "title" | "when" | "at" | "repeat" | "done">>) => void;
  addNote: (title: string, body: string) => void;
  updateNote: (id: string, title: string, body: string) => void;
  deleteNote: (id: string) => void;
  addEvent: (title: string, date: string, time: string) => void;
  deleteEvent: (id: string) => void;
  deleteApp: (id: string) => void;
  togglePin: (id: string) => void;
  setCap: (key: keyof Caps, value: boolean) => void;
  setAuto: (key: keyof AutoPrefs, value: boolean) => void;
  pushSiri: (phrase: string, summary: string) => void;
  setNotice: (notice: string | null) => void;
  setReturnTo: (returnTo: string | null) => void;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentId) => void;
  setDefaultBotId: (defaultBotId: string | null) => void;
  setXaiApiKey: (xaiApiKey: string) => void;
  setXaiModel: (xaiModel: string) => void;
  setVoicePrefs: (patch: Partial<VoicePrefs>) => void;
  setOnboardingDone: (onboardingDone: boolean) => void;
  saveAppData: (appId: string, key: string, value: unknown) => void;
  restoreSamples: () => void;
  resetLocal: () => void;
  exportBackup: () => PocketBackup["data"];
  importBackup: (data: PocketBackup["data"]) => void;
  markNotified: (keys: string[]) => void;
};

const emptyCaps: Caps = { reminders: true, notes: true, calendar: true, miniapps: true };
const emptyAuto: AutoPrefs = { notify: false, morning: true };

function fresh(): Persisted {
  return {
    chats: [],
    activeChatId: null,
    bots: DEFAULT_BOTS,
    reminders: [],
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
    voice: { ...DEFAULT_VOICE_PREFS },
    onboardingDone: false,
  };
}

function isTheme(value: unknown): value is ThemeMode {
  return value === "system" || value === "light" || value === "dark";
}

function isAccent(value: unknown): value is AccentId {
  return value === "coral" || value === "ocean" || value === "forest" || value === "violet" || value === "slate";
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

export const usePocket = create<PocketState>()(
  persist(
    (set, get) => ({
      ...fresh(),
      notice: null,
      returnTo: null,
      createChat: (botId) => {
        const id = crypto.randomUUID();
        const resolved = botId === undefined ? get().defaultBotId : botId;
        const chat: Chat = {
          id,
          title: "",
          botId: resolved,
          messages: [],
          updatedAt: Date.now(),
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
            const title =
              untitled(chat.title) && message.role === "user"
                ? message.content.trim().slice(0, 48)
                : chat.title;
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
              brief: bot.brief.trim().slice(0, 400),
              builtin: false,
            },
          ],
        })),
      removeBot: (id) =>
        set((state) => ({
          bots: state.bots.filter((bot) => bot.builtin || bot.id !== id),
        })),
      addReminder: (title, when, at, repeat = "none") =>
        set((state) => ({
          reminders: [
            {
              id: crypto.randomUUID(),
              title: title.trim().slice(0, 140),
              when: when.trim().slice(0, 80),
              at: at === undefined ? (resolveWhen(when)?.toISOString() ?? null) : at,
              done: false,
              repeat,
            },
            ...state.reminders,
          ].slice(0, 100),
        })),
      toggleReminder: (id) =>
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
        })),
      deleteReminder: (id) =>
        set((state) => ({ reminders: state.reminders.filter((item) => item.id !== id) })),
      rescheduleReminder: (id, at, when) =>
        set((state) => ({
          reminders: state.reminders.map((item) => (item.id === id ? { ...item, at, when, done: false } : item)),
        })),
      updateReminder: (id, patch) =>
        set((state) => ({
          reminders: state.reminders.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        })),
      addNote: (title, body) =>
        set((state) => ({
          notes: [
            {
              id: crypto.randomUUID(),
              title: title.trim().slice(0, 120) || dict(get().locale).defaults.note,
              body: body.trim().slice(0, 8000),
              updatedAt: Date.now(),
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
      deleteNote: (id) => set((state) => ({ notes: state.notes.filter((note) => note.id !== id) })),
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
      setAuto: (key, value) => set((state) => ({ auto: { ...state.auto, [key]: value } })),
      pushSiri: (phrase, summary) =>
        set((state) => ({
          siriLog: [
            {
              id: crypto.randomUUID(),
              at: Date.now(),
              phrase: phrase.trim().slice(0, 180),
              summary: summary.trim().slice(0, 180),
            },
            ...state.siriLog,
          ].slice(0, 12),
        })),
      setNotice: (notice) => set({ notice }),
      setReturnTo: (returnTo) => set({ returnTo }),
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setDefaultBotId: (defaultBotId) => set({ defaultBotId }),
      setXaiApiKey: (xaiApiKey) => set({ xaiApiKey: xaiApiKey.trim().slice(0, 200) }),
      setXaiModel: (xaiModel) => set({ xaiModel: xaiModel.trim().slice(0, 80) || DEFAULT_XAI_MODEL }),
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
      resetLocal: () =>
        set((state) => ({
          ...fresh(),
          locale: state.locale,
          theme: state.theme,
          accent: state.accent,
          notice: null,
          returnTo: null,
        })),
      exportBackup: () => {
        const state = get();
        return {
          chats: state.chats,
          activeChatId: state.activeChatId,
          bots: state.bots,
          reminders: state.reminders,
          notes: state.notes,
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
          defaultBotId: state.defaultBotId,
          xaiApiKey: state.xaiApiKey,
          xaiModel: state.xaiModel,
        };
      },
      importBackup: (data) =>
        set((state) => ({
          ...state,
          ...data,
          bots: mergeBots(data.bots),
          caps: { ...emptyCaps, ...data.caps },
          auto: { ...emptyAuto, ...data.auto },
          voice: state.voice,
          accent: state.accent,
          onboardingDone: state.onboardingDone,
          notice: null,
          returnTo: null,
        })),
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
        notes: state.notes,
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
        voice: state.voice,
        onboardingDone: state.onboardingDone,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Persisted>;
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
          xaiApiKey: typeof saved.xaiApiKey === "string" ? saved.xaiApiKey : "",
          xaiModel: typeof saved.xaiModel === "string" && saved.xaiModel.trim() ? saved.xaiModel.trim().slice(0, 80) : DEFAULT_XAI_MODEL,
          onboardingDone: Boolean(saved.onboardingDone),
          reminders: (saved.reminders ?? current.reminders).map((item) => ({
            ...item,
            repeat: item.repeat ?? "none",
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
