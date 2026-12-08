import type { Caps, PocketData } from "@/lib/types";

export function pocketContext(data: PocketData, caps: Caps): string {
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
    .map((event) => `- ${event.date || "bez data"} ${event.time} ${event.title}`.trim())
    .join("\n");
  const apps = data.apps
    .slice(0, 12)
    .map((app) => `- ${app.name}`)
    .join("\n");
  const off = [
    !caps.reminders ? "připomínky" : "",
    !caps.notes ? "poznámky" : "",
    !caps.calendar ? "kalendář" : "",
    !caps.miniapps ? "miniaplikace" : "",
  ].filter(Boolean);

  return [
    "Připomínky:",
    reminders || "- žádné",
    "Poznámky:",
    notes || "- žádné",
    "Události:",
    events || "- žádné",
    "Miniaplikace:",
    apps || "- žádné",
    off.length ? `Vypnuto: ${off.join(", ")}.` : "Všechny místní schopnosti jsou zapnuté.",
    "Věty bez placení: připomeň, poznámka, událost, přehled, otevři nákup. Na iOS je Siri napojená přes Zkratky.",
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
