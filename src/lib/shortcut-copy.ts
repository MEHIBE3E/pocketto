import type { ShortcutAction, ShortcutTrigger } from "@/lib/types";

export function triggerLabel(kind: ShortcutTrigger["kind"], locale: string): string {
  const cs = locale === "cs";
  switch (kind) {
    case "manual":
      return cs ? "Ručně" : "Manual";
    case "schedule":
      return cs ? "Plán" : "Schedule";
    case "share_text":
      return cs ? "Sdílení" : "Share";
    case "morning_open":
      return cs ? "Ráno" : "Morning";
    default: {
      const exhaustive: never = kind;
      return String(exhaustive);
    }
  }
}

export function actionSentence(action: ShortcutAction, locale: string): string {
  const cs = locale === "cs";
  switch (action.kind) {
    case "create_reminder":
      return cs
        ? `Vytvořit připomínku „${action.title}“${action.when ? ` (${action.when})` : ""}.`
        : `Create reminder “${action.title}”${action.when ? ` (${action.when})` : ""}.`;
    case "complete_reminder":
      return cs ? `Dokončit připomínku odpovídající „${action.matchTitle}“.` : `Complete the reminder matching “${action.matchTitle}”.`;
    case "create_note":
      return cs ? `Uložit poznámku „${action.title}“.` : `Save note “${action.title}”.`;
    case "create_event":
      return cs
        ? `Vytvořit událost „${action.title}“${action.date ? ` ${action.date}` : ""}${action.time ? ` ${action.time}` : ""}.`
        : `Create event “${action.title}”${action.date ? ` ${action.date}` : ""}${action.time ? ` ${action.time}` : ""}.`;
    case "daily_overview":
      return cs ? "Ukázat dnešní přehled kapsy." : "Show today’s Pocket overview.";
    case "open_app":
      return cs ? `Otevřít miniaplikaci ${action.appId}.` : `Open mini-app ${action.appId}.`;
    case "ai_prompt":
      return cs ? `Zeptat se AI: ${action.prompt}` : `Ask AI: ${action.prompt}`;
    case "notify":
      return cs ? `Ukázat oznámení „${action.title}“.` : `Show notification “${action.title}”.`;
    case "open_url":
      return cs ? `Otevřít odkaz ${action.url}` : `Open link ${action.url}`;
    default: {
      const exhaustive: never = action;
      return String(exhaustive);
    }
  }
}

export function blankAction(kind: ShortcutAction["kind"], locale: string): ShortcutAction {
  const id = crypto.randomUUID();
  const cs = locale === "cs";
  switch (kind) {
    case "create_reminder":
      return { id, kind, title: cs ? "Nová připomínka" : "New reminder", when: cs ? "zítra v 9:00" : "tomorrow at 9:00" };
    case "complete_reminder":
      return { id, kind, matchTitle: cs ? "mléko" : "milk" };
    case "create_note":
      return { id, kind, title: cs ? "Poznámka" : "Note", body: "" };
    case "create_event":
      return { id, kind, title: cs ? "Událost" : "Event", date: "", time: "" };
    case "daily_overview":
      return { id, kind };
    case "open_app":
      return { id, kind, appId: "app-shop" };
    case "ai_prompt":
      return { id, kind, prompt: cs ? "Shrň dnešek" : "Summarize today", output: "note" };
    case "notify":
      return { id, kind, title: "Pocketto", body: "" };
    case "open_url":
      return { id, kind, url: "https://" };
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}
