import {
  describeDay,
  intentFromSearch,
  interpret,
  safeShortcutReturn,
  type Intent,
} from "@/lib/commands";
import { dict, fill, LOCALE_META } from "@/lib/i18n";
import { nextReminderAt, notifyKey } from "@/lib/reminders";
import { sampleName } from "@/lib/sample-apps";
import { runTurn } from "@/lib/run-turn";
import { usePocket } from "@/lib/store";

const LAUNCH_KEYS = ["akce", "action", "text", "kdy", "when", "nazev", "name", "title", "den", "day", "date", "cas", "time", "x-success"];

let started = false;
let watching = false;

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

export async function consumeLaunch() {
  if (started || typeof window === "undefined") return;
  started = true;
  const params = new URLSearchParams(window.location.search);
  const intent = intentFromSearch(params, usePocket.getState().locale);
  const back = safeShortcutReturn(params.get("x-success"));
  if (back) usePocket.getState().setReturnTo(back);
  if (intent) {
    const phrase = params.get("text") || params.get("nazev") || params.get("akce") || "";
    await dispatchIntent(intent, phrase);
  } else {
    takeMorningBrief();
  }
  if (!params.get("akce") && !params.get("action")) return;
  const url = new URL(window.location.href);
  for (const key of LAUNCH_KEYS) url.searchParams.delete(key);
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, "", next);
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

export function watchReminders() {
  if (watching || typeof window === "undefined") return () => {};
  watching = true;
  const tick = () => {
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
