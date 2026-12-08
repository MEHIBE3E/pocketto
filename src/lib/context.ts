import { dict, fill } from "@/lib/i18n";
import { presentSample } from "@/lib/sample-apps";
import type { Caps, PocketData } from "@/lib/types";

export function pocketContext(data: PocketData, caps: Caps, locale: string = "en"): string {
  const copy = dict(locale).context;
  const reminders = data.reminders
    .slice(0, 12)
    .map((item) => `- [${item.done ? "x" : " "}] ${item.title}${item.when ? ` — ${item.when}` : ""}`)
    .join("\n");
  const notes = data.notes
    .slice(0, 8)
    .map((note) => `- ${note.title}`)
    .join("\n");
  const events = data.events
    .slice(0, 12)
    .map((event) => `- ${event.date || copy.noDate} ${event.time} ${event.title}`.trim())
    .join("\n");
  const apps = data.apps
    .slice(0, 12)
    .map((app) => `- ${presentSample(app, locale).name}`)
    .join("\n");
  const off = [
    !caps.reminders ? copy.capReminders : "",
    !caps.notes ? copy.capNotes : "",
    !caps.calendar ? copy.capCalendar : "",
    !caps.miniapps ? copy.capApps : "",
  ].filter(Boolean);

  return [
    copy.reminders,
    reminders || `- ${copy.none}`,
    copy.notes,
    notes || `- ${copy.none}`,
    copy.events,
    events || `- ${copy.none}`,
    copy.apps,
    apps || `- ${copy.none}`,
    off.length ? fill(copy.off, { items: off.join(", ") }) : copy.allOn,
    copy.freePhrases,
  ]
    .join("\n")
    .slice(0, 3500);
}

export function toolsForCaps(caps: Caps): string[] {
  const names: string[] = [];
  if (caps.reminders) names.push("create_reminder", "complete_reminder");
  if (caps.notes) names.push("create_note");
  if (caps.calendar) names.push("create_event");
  if (caps.miniapps) names.push("build_mini_app");
  return names;
}
