import {
  describeDay,
  intentFromSearch,
  interpret,
  safeShortcutReturn,
  type Intent,
} from "@/lib/commands";
import { dict, fill, LOCALE_META } from "@/lib/i18n";
import { isAndroidNative } from "@/lib/pocketto-native";
import { nextReminderAt, notifyKey } from "@/lib/reminders";
import { consumeNativeShares } from "@/lib/share-intake";
import { requestOpenUrlConfirm } from "@/lib/open-url-confirm";
import { beginShortcutRun, endShortcutRun } from "@/lib/shortcut-run-lock";
import { runShortcut } from "@/lib/shortcuts";
import { hydrateNativeReminders, usePocket } from "@/lib/store";
import { sampleName } from "@/lib/sample-apps";
import { runTurn } from "@/lib/run-turn";
import type { ViewId } from "@/lib/types";

const LAUNCH_KEYS = [
  "akce",
  "action",
  "text",
  "kdy",
  "when",
  "nazev",
  "name",
  "title",
  "den",
  "day",
  "date",
  "cas",
  "time",
  "x-success",
  "view",
];

let started = false;
let watching = false;
let urlListenerAttached = false;

export async function dispatchIntent(intent: Intent, phrase: string) {
  const store = usePocket.getState();
  const copy = dict(store.locale).launch;
  let summary = copy.done;

  switch (intent.kind) {
    case "reminder": {
      if (!store.caps.reminders) {
        summary = copy.remindersOff;
        break;
      }
      store.addReminder(intent.title, intent.when, intent.at);
      summary = fill(copy.reminder, { title: intent.title });
      store.setView("pocket");
      store.setPocketTab("siri");
      break;
    }
    case "note": {
      if (!store.caps.notes) {
        summary = copy.notesOff;
        break;
      }
      store.addNote(intent.title, intent.body);
      summary = fill(copy.note, { title: intent.title });
      store.setView("pocket");
      store.setPocketTab("siri");
      break;
    }
    case "event": {
      if (!store.caps.calendar) {
        summary = copy.calendarOff;
        break;
      }
      store.addEvent(intent.title, intent.date, intent.time);
      summary = fill(copy.event, { title: intent.title });
      store.setView("pocket");
      store.setPocketTab("siri");
      break;
    }
    case "overview": {
      summary = describeDay(store.reminders, store.events, new Date(), store.locale);
      store.setView("pocket");
      store.setPocketTab("siri");
      break;
    }
    case "ask": {
      summary = copy.sent;
      store.setView("chat");
      await runTurn(intent.text, null, store.activeChatId);
      break;
    }
    case "app": {
      const app = store.apps.find((item) => item.id === intent.id);
      if (!app) {
        summary = copy.appMissing;
        break;
      }
      store.setOpenApp(app.id);
      summary = fill(copy.opened, { name: sampleName(app.id, store.locale) ?? app.name });
      break;
    }
    default:
      summary = copy.unknown;
      store.setView("pocket");
      store.setPocketTab("siri");
  }

  usePocket.getState().pushSiri(phrase || summary, summary);
  usePocket.getState().setNotice(summary);
}

export async function runPhrase(phrase: string) {
  const trimmed = phrase.trim();
  if (!trimmed) return;
  await dispatchIntent(interpret(trimmed, usePocket.getState().locale), trimmed);
}

function hostOf(url: URL): string {
  const host = (url.hostname || url.host || "").replace(/^\/+/, "").toLowerCase();
  if (host) return host.split(":")[0] ?? host;
  return url.pathname.replace(/^\/+/, "").split("/")[0]?.toLowerCase() ?? "";
}

export async function consumeAppUrl(raw: string): Promise<boolean> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    try {
      url = new URL(raw, "pocketto://chat");
    } catch {
      return false;
    }
  }

  const target = hostOf(url);
  const text = (url.searchParams.get("text") || url.searchParams.get("title") || "").trim();
  const store = usePocket.getState();
  const isScheme = url.protocol === "pocketto:";
  const viewParam = (url.searchParams.get("view") || "").toLowerCase();

  const openNew = target === "new" || viewParam === "new";
  const openVoice = target === "voice" || viewParam === "voice";
  const openChat = target === "chat" || viewParam === "chat" || isScheme;
  const openReminders = target === "reminders" || viewParam === "reminders";
  const openPocket = target === "pocket" || viewParam === "pocket";
  const openShare = target === "share" || viewParam === "share";
  const shortcutId =
    target === "shortcut"
      ? decodeURIComponent((url.pathname || "").replace(/^\/+/, "").split("/")[0] || url.searchParams.get("id") || "")
      : (url.searchParams.get("shortcut") || "").trim();

  if (!openNew && !openVoice && !openChat && !openReminders && !openPocket && !openShare && !shortcutId && !text) return false;

  if (shortcutId) {
    const shortcut = store.shortcuts.find((item) => item.id === shortcutId && item.enabled);
    store.setView("pocket");
    store.setPocketTab("siri");
    if (shortcut) await runShortcut(shortcut, { confirmOpenUrl: requestOpenUrlConfirm });
    else store.setNotice(store.locale === "cs" ? "Zkratka není dostupná." : "That shortcut is not available.");
    return true;
  }

  if (openShare) {
    const intake = await consumeNativeShares();
    if (intake.attachments.length) store.setPendingShares(intake.attachments);
    if (intake.rejected.length) {
      store.setNotice(
        intake.rejected.some((item) => item.error === "TOO_LARGE")
          ? dict(store.locale).pocket.shareTooLarge
          : dict(store.locale).pocket.shareFailed,
      );
    }
    store.setView("pocket");
    store.setPocketTab("notes");
    return true;
  }

  if (openVoice) {
    store.setView("voice");
  } else if (openReminders) {
    store.setView("reminders");
  } else if (openPocket) {
    store.setView("pocket");
    store.setPocketTab("reminders");
  } else if (openNew || openChat || text) {
    store.setView("chat");
  }

  if (text) {
    const shareShortcuts = store.shortcuts.filter((item) => item.enabled && item.trigger.kind === "share_text");
    if (shareShortcuts.length) {
      for (const shortcut of shareShortcuts) {
        await runShortcut(shortcut, { sharedText: text, confirmOpenUrl: requestOpenUrlConfirm });
      }
      store.setView("pocket");
      store.setPocketTab("notes");
      return true;
    }
  }

  if (openNew || text) {
    const id = store.createChat();
    store.setActive(id);
    if (text) await runTurn(text, null, id);
    return true;
  }

  return openVoice || openChat || openReminders || openPocket;
}

async function attachUrlListener() {
  if (urlListenerAttached || typeof window === "undefined") return;
  urlListenerAttached = true;
  try {
    const { App } = await import("@capacitor/app");
    App.addListener("appUrlOpen", (event) => {
      if (event?.url) void consumeAppUrl(event.url);
    });
  } catch {
    /* web */
  }
}

async function attachResumeReconcile() {
  if (!isAndroidNative()) return;
  try {
    const { App } = await import("@capacitor/app");
    App.addListener("appStateChange", (state) => {
      if (state.isActive) void hydrateNativeReminders();
    });
  } catch {
    /* web preview */
  }
}

export async function consumeLaunch() {
  if (started || typeof window === "undefined") return;
  started = true;
  await attachUrlListener();
  await attachResumeReconcile();
  await hydrateNativeReminders();
  const leftoverShares = await consumeNativeShares();
  if (leftoverShares.attachments.length) {
    usePocket.getState().setPendingShares(leftoverShares.attachments);
  }

  let handled = false;
  try {
    const { App } = await import("@capacitor/app");
    const launch = await App.getLaunchUrl();
    if (launch?.url) handled = await consumeAppUrl(launch.url);
  } catch {
    /* web */
  }

  const params = new URLSearchParams(window.location.search);
  const intent = intentFromSearch(params, usePocket.getState().locale);
  const back = safeShortcutReturn(params.get("x-success"));
  if (back) usePocket.getState().setReturnTo(back);

  if (!handled) {
    const view = (params.get("view") || "").toLowerCase();
    if (view === "voice" || view === "chat" || view === "reminders" || view === "bots" || view === "apps" || view === "pocket") {
      usePocket.getState().setView(view as ViewId);
      handled = true;
    }
    if (view === "new" || params.get("action") === "new" || params.get("akce") === "novy") {
      const id = usePocket.getState().createChat();
      usePocket.getState().setActive(id);
      usePocket.getState().setView("chat");
      handled = true;
    }
  }

  if (!handled && intent) {
    const phrase = params.get("text") || params.get("nazev") || params.get("akce") || "";
    await dispatchIntent(intent, phrase);
  } else if (!handled) {
    takeMorningBrief();
  }
  await runMorningOpenShortcuts();
  if (!params.get("akce") && !params.get("action") && !params.get("view")) return;
  const url = new URL(window.location.href);
  for (const key of LAUNCH_KEYS) url.searchParams.delete(key);
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, "", next);
}

async function runMorningOpenShortcuts() {
  const store = usePocket.getState();
  const hour = new Date().getHours();
  if (hour < 5 || hour >= 12) return;
  const today = new Date().toLocaleDateString("en-CA");
  for (const shortcut of store.shortcuts) {
    if (!shortcut.enabled || shortcut.trigger.kind !== "morning_open") continue;
    if (shortcut.lastRunAt && new Date(shortcut.lastRunAt).toLocaleDateString("en-CA") === today) continue;
    await runShortcut(shortcut, { confirmOpenUrl: requestOpenUrlConfirm });
  }
}

function takeMorningBrief() {
  const store = usePocket.getState();
  if (!store.auto.morning) return;
  const hour = new Date().getHours();
  if (hour < 6 || hour >= 11) return;
  const day = new Date().toLocaleDateString("en-CA");
  if (store.briefDay === day) return;
  usePocket.setState({ briefDay: day });
  const copy = dict(store.locale).launch;
  const summary = describeDay(store.reminders, store.events, new Date(), store.locale);
  store.pushSiri(copy.morningTitle, summary);
  store.setNotice(fill(copy.morning, { summary }));
  store.setView("pocket");
  store.setPocketTab("siri");
}

async function runDueScheduledShortcuts() {
  const store = usePocket.getState();
  const now = Date.now();
  for (const shortcut of store.shortcuts) {
    if (!shortcut.enabled || shortcut.trigger.kind !== "schedule") continue;
    const at = Date.parse(shortcut.trigger.at);
    if (!Number.isFinite(at) || at > now) continue;
    if (shortcut.lastRunAt && shortcut.lastRunAt >= at) continue;
    if (!beginShortcutRun(shortcut.id)) continue;
    try {
      await runShortcut(shortcut, { confirmOpenUrl: requestOpenUrlConfirm });
      const next = nextReminderAt(shortcut.trigger.at, shortcut.trigger.repeat);
      if (next) {
        usePocket.getState().updateShortcut(shortcut.id, {
          trigger: { ...shortcut.trigger, at: next },
        });
      }
    } finally {
      endShortcutRun(shortcut.id);
    }
  }
}

export function watchReminders() {
  if (watching || typeof window === "undefined") return () => {};
  watching = true;
  const tick = () => {
    void runDueScheduledShortcuts();
    if (isAndroidNative()) {
      void hydrateNativeReminders();
      return;
    }
    const store = usePocket.getState();
    if (!store.auto.notify || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const due = store.reminders.filter(
      (item) =>
        item.at &&
        !item.done &&
        !store.notified.includes(notifyKey(item.id, item.at)) &&
        new Date(item.at).getTime() <= Date.now(),
    );
    if (!due.length) return;
    const keys: string[] = [];
    for (const item of due) {
      keys.push(notifyKey(item.id, item.at));
      try {
        new Notification("Pocketto", { body: item.title, tag: notifyKey(item.id, item.at) });
      } catch {
        /* browser refused the notification */
      }
      const repeat = item.repeat ?? "none";
      if (repeat !== "none" && item.at) {
        const next = nextReminderAt(item.at, repeat);
        if (next) {
          const when = new Date(next).toLocaleString(LOCALE_META[store.locale].intl, {
            day: "numeric",
            month: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
          store.rescheduleReminder(item.id, next, when);
        }
      }
    }
    store.markNotified(keys);
  };
  tick();
  const id = window.setInterval(tick, 30_000);
  return () => {
    watching = false;
    window.clearInterval(id);
  };
}
