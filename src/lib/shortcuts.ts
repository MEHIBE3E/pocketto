import type {
  ReminderRepeat,
  Shortcut,
  ShortcutAction,
  ShortcutDraft,
  ShortcutDraftBody,
  ShortcutTrigger,
} from "@/lib/types";

const REPEATS = new Set<ReminderRepeat>(["none", "daily", "weekly", "weekdays"]);
const ACTION_KINDS = new Set([
  "create_reminder",
  "complete_reminder",
  "create_note",
  "create_event",
  "daily_overview",
  "open_app",
  "ai_prompt",
  "notify",
  "open_url",
]);
const TRIGGER_KINDS = new Set(["manual", "schedule", "share_text", "morning_open"]);
const BLOCKED_ACTION = /sms|call|phone|wifi|bluetooth|location|webhook|http_request|intent|accessibility/i;

export type ShortcutStepStatus = "ok" | "running" | "waiting" | "error";

export type ShortcutStepResult = {
  id: string;
  kind: string;
  status: ShortcutStepStatus;
  detail: string;
};

export type ShortcutRunResult = {
  ok: boolean;
  summary: string;
  steps: ShortcutStepResult[];
};

export type ShortcutRuntime = {
  locale: string;
  hasApiKey: boolean;
  addReminder: (title: string, when: string, at?: string, repeat?: ReminderRepeat) => void;
  completeReminder: (matchTitle: string) => boolean;
  addNote: (title: string, body: string) => void;
  addEvent: (title: string, date: string, time: string) => void;
  dailyOverview: () => string;
  openApp: (appId: string) => boolean;
  runAi: (prompt: string) => Promise<string>;
  notify: (title: string, body: string) => void;
  openUrl: (url: string) => void;
  recordRun: (entry: { shortcutId: string; phrase: string; summary: string; ok: boolean }) => void;
};

export type RunShortcutOptions = {
  dryRun?: boolean;
  confirmOpenUrl?: (url: string, label?: string) => Promise<boolean>;
  sharedText?: string;
  runtime?: ShortcutRuntime;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function asRepeat(value: unknown): ReminderRepeat {
  return typeof value === "string" && REPEATS.has(value as ReminderRepeat) ? (value as ReminderRepeat) : "none";
}

export function isAllowedOpenUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parseTrigger(value: unknown): ShortcutTrigger | string {
  const row = asRecord(value);
  const kind = text(row.kind, 32);
  if (!TRIGGER_KINDS.has(kind)) return `Unsupported trigger: ${kind || "missing"}`;
  if (kind === "manual") return { kind: "manual" };
  if (kind === "share_text") return { kind: "share_text" };
  if (kind === "morning_open") return { kind: "morning_open" };
  const at = text(row.at, 40);
  if (!at || Number.isNaN(Date.parse(at))) return "Schedule trigger needs a valid time.";
  return {
    kind: "schedule",
    repeat: asRepeat(row.repeat) === "none" ? "daily" : asRepeat(row.repeat),
    at,
    notifyId: typeof row.notifyId === "number" ? row.notifyId : undefined,
  };
}

function parseAction(value: unknown, index: number): ShortcutAction | string {
  const row = asRecord(value);
  const kind = text(row.kind, 40);
  const id = text(row.id, 80) || `step-${index + 1}`;
  if (!ACTION_KINDS.has(kind) || BLOCKED_ACTION.test(kind)) {
    return `Unsupported action: ${kind || "missing"}`;
  }
  switch (kind) {
    case "create_reminder": {
      const title = text(row.title, 140);
      if (!title) return "create_reminder needs a title.";
      return {
        id,
        kind,
        title,
        when: text(row.when, 80),
        at: text(row.at, 40) || undefined,
        repeat: row.repeat !== undefined ? asRepeat(row.repeat) : undefined,
      };
    }
    case "complete_reminder": {
      const matchTitle = text(row.matchTitle, 140);
      if (!matchTitle) return "complete_reminder needs matchTitle.";
      return { id, kind, matchTitle };
    }
    case "create_note":
      return { id, kind, title: text(row.title, 120) || "Note", body: text(row.body, 8000) };
    case "create_event": {
      const title = text(row.title, 140);
      if (!title) return "create_event needs a title.";
      return { id, kind, title, date: text(row.date, 32), time: text(row.time, 16) };
    }
    case "daily_overview":
      return { id, kind };
    case "open_app": {
      const appId = text(row.appId, 80);
      if (!appId) return "open_app needs appId.";
      return { id, kind, appId };
    }
    case "ai_prompt": {
      const prompt = text(row.prompt, 2000);
      const output = row.output === "notify" ? "notify" : row.output === "note" ? "note" : "";
      if (!prompt || !output) return "ai_prompt needs prompt and output note|notify.";
      return { id, kind, prompt, output, noteTitle: text(row.noteTitle, 120) || undefined };
    }
    case "notify": {
      const title = text(row.title, 140);
      if (!title) return "notify needs a title.";
      return { id, kind, title, body: text(row.body, 400) };
    }
    case "open_url": {
      const url = text(row.url, 500);
      if (!isAllowedOpenUrl(url)) return "open_url allows only http:// or https:// URLs.";
      return { id, kind, url, label: text(row.label, 80) || undefined };
    }
    default:
      return `Unsupported action: ${kind}`;
  }
}

export function validateShortcutDraft(input: unknown): ShortcutDraft {
  const row = asRecord(input);
  const name = text(row.name, 48);
  if (!name) return { ok: false, reason: "Shortcut needs a name." };
  const trigger = parseTrigger(row.trigger ?? { kind: "manual" });
  if (typeof trigger === "string") return { ok: false, reason: trigger, unsupportedRequest: trigger };
  if (!Array.isArray(row.actions) || row.actions.length === 0) {
    return { ok: false, reason: "Shortcut needs at least one action." };
  }
  if (row.actions.length > 8) return { ok: false, reason: "A shortcut can have at most 8 steps." };
  const actions: ShortcutAction[] = [];
  for (let i = 0; i < row.actions.length; i += 1) {
    const action = parseAction(row.actions[i], i);
    if (typeof action === "string") return { ok: false, reason: action, unsupportedRequest: action };
    actions.push(action);
  }
  const draft: ShortcutDraftBody = {
    name,
    enabled: row.enabled !== false,
    trigger,
    actions,
  };
  return { ok: true, draft };
}

export function parseBackupShortcuts(value: unknown): Shortcut[] {
  if (!Array.isArray(value)) return [];
  const shortcuts: Shortcut[] = [];
  for (const item of value) {
    const row = asRecord(item);
    const draft = validateShortcutDraft(row);
    if (!draft.ok) continue;
    const id = text(row.id, 80);
    if (!id) continue;
    shortcuts.push({
      id,
      ...draft.draft,
      createdAt: typeof row.createdAt === "number" ? row.createdAt : Date.now(),
      updatedAt: typeof row.updatedAt === "number" ? row.updatedAt : Date.now(),
      lastRunAt: typeof row.lastRunAt === "number" ? row.lastRunAt : undefined,
      lastRunOk: typeof row.lastRunOk === "boolean" ? row.lastRunOk : undefined,
    });
  }
  return shortcuts;
}

export function parseShortcutAiResponse(raw: string): ShortcutDraft {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return validateShortcutDraft(JSON.parse(trimmed) as unknown);
  } catch {
    return { ok: false, reason: "The model did not return valid shortcut JSON." };
  }
}

export function shortcutTemplates(locale: string): ShortcutDraftBody[] {
  const cs = locale === "cs";
  return [
    {
      name: cs ? "Ranní start" : "Morning start",
      enabled: true,
      trigger: { kind: "morning_open" },
      actions: [{ id: "t1", kind: "daily_overview" }],
    },
    {
      name: cs ? "Poznámka ze sdílení" : "Note from share",
      enabled: true,
      trigger: { kind: "share_text" },
      actions: [{ id: "t1", kind: "create_note", title: cs ? "Sdílený text" : "Shared text", body: "" }],
    },
    {
      name: cs ? "Připomínka na zítřek" : "Reminder for tomorrow",
      enabled: true,
      trigger: { kind: "manual" },
      actions: [{ id: "t1", kind: "create_reminder", title: cs ? "Zítřejší úkol" : "Tomorrow task", when: cs ? "zítra" : "tomorrow" }],
    },
    {
      name: cs ? "Večerní shrnutí" : "Evening summary",
      enabled: true,
      trigger: { kind: "schedule", repeat: "daily", at: nextEveningIso() },
      actions: [
        { id: "t1", kind: "daily_overview" },
        { id: "t2", kind: "notify", title: cs ? "Večerní shrnutí" : "Evening summary", body: cs ? "Přehled dne je připravený." : "Today’s overview is ready." },
      ],
    },
    {
      name: cs ? "Najít v kapse" : "Find in Pocket",
      enabled: true,
      trigger: { kind: "manual" },
      actions: [{ id: "t1", kind: "daily_overview" }],
    },
  ];
}

function nextEveningIso(): string {
  const date = new Date();
  date.setHours(20, 0, 0, 0);
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

async function defaultRuntime(): Promise<ShortcutRuntime> {
  const { usePocket } = await import("@/lib/store");
  const { hasAnyProviderKey } = await import("@/lib/providers");
  const { describeDay } = await import("@/lib/commands");
  const { runAgentTurn } = await import("@/lib/agent-client");
  return {
    get locale() {
      return usePocket.getState().locale;
    },
    get hasApiKey() {
      return hasAnyProviderKey(usePocket.getState().providers);
    },
    addReminder(title, when, at, repeat) {
      usePocket.getState().addReminder(title, when, at, repeat);
    },
    completeReminder(matchTitle) {
      const needle = matchTitle.trim().toLowerCase();
      const hit = usePocket.getState().reminders.find((item) => !item.done && item.title.toLowerCase().includes(needle));
      if (!hit) return false;
      usePocket.getState().toggleReminder(hit.id);
      return true;
    },
    addNote(title, body) {
      usePocket.getState().addNote(title, body);
    },
    addEvent(title, date, time) {
      usePocket.getState().addEvent(title, date, time);
    },
    dailyOverview() {
      const state = usePocket.getState();
      return describeDay(state.reminders, state.events, new Date(), state.locale);
    },
    openApp(appId) {
      const exists = usePocket.getState().apps.some((app) => app.id === appId);
      if (!exists) return false;
      usePocket.getState().setOpenApp(appId);
      return true;
    },
    async runAi(prompt) {
      const state = usePocket.getState();
      const result = await runAgentTurn({
        persona: { kind: "kapsa", name: "Pocketto", role: "assistant", brief: "", roster: [] },
        history: [{ role: "user", content: prompt }],
        context: "",
        tools: [],
        toolRound: null,
        locale: state.locale,
      });
      if (!result.ok) throw new Error(result.error);
      return result.text.trim();
    },
    notify(title, body) {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification(title, { body });
        } catch {
          /* browser refused */
        }
      }
      usePocket.getState().setNotice(`${title}: ${body}`.trim());
    },
    openUrl(url) {
      if (typeof window !== "undefined") window.open(url, "_blank", "noopener,noreferrer");
    },
    recordRun(entry) {
      const state = usePocket.getState();
      state.pushSiri(entry.phrase, entry.summary, { shortcutId: entry.shortcutId, ok: entry.ok });
      state.recordShortcutRun(entry.shortcutId, entry.ok);
    },
  };
}

export async function runShortcut(shortcut: Shortcut, opts: RunShortcutOptions = {}): Promise<ShortcutRunResult> {
  const runtime = opts.runtime ?? (await defaultRuntime());
  const steps: ShortcutStepResult[] = shortcut.actions.map((action) => ({
    id: action.id,
    kind: action.kind,
    status: "waiting",
    detail: "",
  }));

  const fail = (index: number, detail: string): ShortcutRunResult => {
    steps[index] = { ...steps[index]!, status: "error", detail };
    const summary = detail;
    if (!opts.dryRun) runtime.recordRun({ shortcutId: shortcut.id, phrase: shortcut.name, summary, ok: false });
    return { ok: false, summary, steps };
  };

  for (let i = 0; i < shortcut.actions.length; i += 1) {
    const action = shortcut.actions[i]!;
    steps[i] = { ...steps[i]!, status: "running" };
    try {
      if (action.kind === "open_url") {
        if (!opts.confirmOpenUrl) {
          if (opts.dryRun) {
            steps[i] = { ...steps[i]!, status: "waiting", detail: action.url };
            continue;
          }
          return fail(i, "open_url needs confirmation.");
        }
        const allowed = await opts.confirmOpenUrl(action.url, action.label);
        if (!allowed) {
          if (opts.dryRun) {
            steps[i] = { ...steps[i]!, status: "waiting", detail: action.url };
            continue;
          }
          return fail(i, "open_url was not confirmed.");
        }
        if (!opts.dryRun) runtime.openUrl(action.url);
        steps[i] = { ...steps[i]!, status: "ok", detail: action.url };
        continue;
      }
      if (action.kind === "ai_prompt") {
        if (!runtime.hasApiKey) return fail(i, runtime.locale === "cs" ? "Chybí API klíč." : "API key is missing.");
        const textOut = opts.dryRun ? action.prompt : await runtime.runAi(action.prompt);
        if (!opts.dryRun) {
          if (action.output === "note") runtime.addNote(action.noteTitle || shortcut.name, textOut);
          else runtime.notify(shortcut.name, textOut);
        }
        steps[i] = { ...steps[i]!, status: "ok", detail: textOut };
        continue;
      }
      if (opts.dryRun) {
        steps[i] = { ...steps[i]!, status: "ok", detail: "dry-run" };
        continue;
      }
      switch (action.kind) {
        case "create_reminder":
          runtime.addReminder(action.title, action.when, action.at, action.repeat);
          break;
        case "complete_reminder":
          if (!runtime.completeReminder(action.matchTitle)) return fail(i, "No matching reminder.");
          break;
        case "create_note":
          runtime.addNote(action.title, action.body || opts.sharedText || "");
          break;
        case "create_event":
          runtime.addEvent(action.title, action.date, action.time);
          break;
        case "daily_overview":
          steps[i] = { ...steps[i]!, status: "ok", detail: runtime.dailyOverview() };
          continue;
        case "open_app":
          if (!runtime.openApp(action.appId)) return fail(i, "App is missing.");
          break;
        case "notify":
          runtime.notify(action.title, action.body);
          break;
        default: {
          const exhaustive: never = action;
          return fail(i, `Unsupported action: ${String(exhaustive)}`);
        }
      }
      steps[i] = { ...steps[i]!, status: "ok", detail: action.kind };
    } catch (error) {
      return fail(i, error instanceof Error ? error.message : "Step failed.");
    }
  }

  const summary = steps.map((step) => step.detail).filter(Boolean).join(" · ") || shortcut.name;
  if (!opts.dryRun) runtime.recordRun({ shortcutId: shortcut.id, phrase: shortcut.name, summary, ok: true });
  return { ok: true, summary, steps };
}
