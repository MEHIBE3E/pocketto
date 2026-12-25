export type ViewId = "chat" | "bots" | "apps" | "pocket" | "voice" | "reminders";

export type OsChoice = "ios" | "android" | null;

export type PocketTab = "reminders" | "notes" | "calendar" | "caps" | "siri";

export type Caps = {
  reminders: boolean;
  notes: boolean;
  calendar: boolean;
  miniapps: boolean;
};

export type ReminderRepeat = "none" | "daily" | "weekly" | "weekdays";

export type ThemeMode = "system" | "light" | "dark";

export type AccentId = "coral" | "ocean" | "forest" | "violet" | "slate";

export type AiProviderId = "xai" | "openai" | "gemini" | "anthropic" | "custom";

export type AttachmentKind = "image" | "pdf" | "text" | "file";

export type PocketAttachment = {
  id: string;
  kind: AttachmentKind;
  name: string;
  mime: string;
  size: number;
  uri?: string;
  dataUrl?: string;
  textExtract?: string;
};

export type ChatAttachment = {
  id: string;
  kind: AttachmentKind;
  name: string;
  mime: string;
  dataUrl?: string;
  textExtract?: string;
  size: number;
  uri?: string;
};

export type VoicePrefs = {
  handsFree: boolean;
  wakeEnabled: boolean;
  ttsVoiceURI: string;
  speechRate: number;
};

export type Reminder = {
  id: string;
  title: string;
  when: string;
  at?: string | null;
  done: boolean;
  repeat?: ReminderRepeat;
  notifyId?: number | null;
};

export type NativeReminderSnapshot = {
  id: string;
  notifyId: number;
  title: string;
  atEpochMs: number;
  repeat: ReminderRepeat;
  whenLabel: string;
  done: boolean;
  kind?: "reminder" | "shortcut";
  shortcutId?: string;
};

export type ShortcutTrigger =
  | { kind: "manual" }
  | { kind: "schedule"; repeat: ReminderRepeat; at: string; notifyId?: number | null }
  | { kind: "share_text" }
  | { kind: "morning_open" };

export type ShortcutAction =
  | { id: string; kind: "create_reminder"; title: string; when: string; at?: string; repeat?: ReminderRepeat }
  | { id: string; kind: "complete_reminder"; matchTitle: string }
  | { id: string; kind: "create_note"; title: string; body: string }
  | { id: string; kind: "create_event"; title: string; date: string; time: string }
  | { id: string; kind: "daily_overview" }
  | { id: string; kind: "open_app"; appId: string }
  | { id: string; kind: "ai_prompt"; prompt: string; output: "note" | "notify"; noteTitle?: string }
  | { id: string; kind: "notify"; title: string; body: string }
  | { id: string; kind: "open_url"; url: string; label?: string };

export type Shortcut = {
  id: string;
  name: string;
  enabled: boolean;
  trigger: ShortcutTrigger;
  actions: ShortcutAction[];
  createdAt: number;
  updatedAt: number;
  lastRunAt?: number;
  lastRunOk?: boolean;
};

export type ShortcutDraftBody = Omit<Shortcut, "id" | "createdAt" | "updatedAt" | "lastRunAt" | "lastRunOk">;

export type ShortcutDraft =
  | { ok: true; draft: ShortcutDraftBody; warnings?: string[] }
  | { ok: false; reason: string; unsupportedRequest?: string };

export type Note = {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
  attachments?: PocketAttachment[];
};

export type CalEvent = {
  id: string;
  title: string;
  date: string;
  time: string;
};

export type MorningBrief = {
  empty: boolean;
  overdue: Reminder[];
  todayReminders: Reminder[];
  todayEvents: CalEvent[];
  recentNotes: Note[];
  aiSummary?: string;
};

export type PocketSearchKind = "reminder" | "note" | "event";

export type PocketSearchFilter = "all" | PocketSearchKind;

export type PocketSearchHit = {
  kind: PocketSearchKind;
  id: string;
  title: string;
  snippet: string;
  meta: string;
  score: number;
  attachmentName?: string;
};

export type MiniApp = {
  id: string;
  name: string;
  description: string;
  html: string;
  pinned: boolean;
  builtin: boolean;
  createdAt: number;
};

export type Bot = {
  id: string;
  name: string;
  role: string;
  brief: string;
  builtin: boolean;
  emoji?: string;
  color?: string;
  provider?: AiProviderId | null;
  model?: string | null;
};

export type Step = {
  id: string;
  name: string;
  summary: string;
  ok: boolean;
  appId?: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachment[];
  steps?: Step[];
  createdAt: number;
};

export type Chat = {
  id: string;
  title: string;
  botId: string | null;
  messages: ChatMessage[];
  updatedAt: number;
  pinned?: boolean;
};

export type ProviderConfig = {
  id: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
};

export type ProvidersState = Record<AiProviderId, ProviderConfig>;

export type ToolName =
  | "create_reminder"
  | "complete_reminder"
  | "create_note"
  | "create_event"
  | "build_mini_app";

export type Persona = {
  kind: "kapsa" | "bot" | "team";
  name: string;
  role: string;
  brief: string;
  roster: { name: string; role: string; brief: string }[];
  provider?: AiProviderId | null;
  model?: string | null;
};

export type HistoryContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type HistoryItem = {
  role: "user" | "assistant";
  content: string | HistoryContentPart[];
};

export type ToolRound = {
  assistantText: string;
  calls: { id: string; name: string; arguments: string }[];
  results: { id: string; content: string }[];
};

export type TurnInput = {
  persona: Persona;
  history: HistoryItem[];
  context: string;
  tools: string[];
  toolRound: ToolRound | null;
  locale: string;
};

export type AgentCall = { id: string; name: string; arguments: string };

export type AgentResult =
  | { ok: true; kind: "message"; text: string }
  | { ok: true; kind: "tools"; text: string; calls: AgentCall[] }
  | { ok: false; error: string };

export type PocketData = {
  reminders: Reminder[];
  notes: Note[];
  events: CalEvent[];
  apps: MiniApp[];
};

export type AutoPrefs = {
  notify: boolean;
  morning: boolean;
};

export type SiriEntry = {
  id: string;
  at: number;
  phrase: string;
  summary: string;
  shortcutId?: string;
  ok?: boolean;
};
