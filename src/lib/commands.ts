import { dict, type Locale } from "@/lib/i18n";
import type { CalEvent, Reminder } from "@/lib/types";

export type SampleAppId = "app-shop" | "app-habits" | "app-focus";

export type Intent =
  | { kind: "reminder"; title: string; when: string; at: string | null }
  | { kind: "note"; title: string; body: string }
  | { kind: "event"; title: string; date: string; time: string }
  | { kind: "overview" }
  | { kind: "ask"; text: string }
  | { kind: "app"; id: SampleAppId }
  | { kind: "unknown" };

export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function localTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function clockOf(text: string): { hour: number; minute: number } | null {
  const ampm = text.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/);
  if (ampm) {
    let hour = Number(ampm[1]);
    const minute = Number(ampm[2] ?? "0");
    if (ampm[3] === "pm" && hour < 12) hour += 12;
    if (ampm[3] === "am" && hour === 12) hour = 0;
    if (hour > 23 || minute > 59) return null;
    return { hour, minute };
  }
  const clock = text.match(/\b(\d{1,2})[:.](\d{2})\b/);
  if (clock) {
    const hour = Number(clock[1]);
    const minute = Number(clock[2]);
    if (hour > 23 || minute > 59) return null;
    return { hour, minute };
  }
  const verbal = text.match(/\b(?:at|v)\s+(\d{1,2})\b/);
  if (verbal) {
    const hour = Number(verbal[1]);
    if (hour > 23) return null;
    return { hour, minute: 0 };
  }
  const hod = text.match(/\b(\d{1,2})\s*hod/);
  if (hod) {
    const hour = Number(hod[1]);
    if (hour > 23) return null;
    return { hour, minute: 0 };
  }
  return null;
}

export function resolveWhen(raw: string, now = new Date()): Date | null {
  const text = fold(raw.trim());
  if (!text) return null;
  const iso = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[t ](\d{2}):(\d{2}))?$/i);
  if (iso) {
    const date = new Date(
      Number(iso[1]),
      Number(iso[2]) - 1,
      Number(iso[3]),
      iso[4] ? Number(iso[4]) : 9,
      iso[5] ? Number(iso[5]) : 0,
      0,
      0,
    );
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(now);
  date.setSeconds(0, 0);
  const hasDay = /\b(?:day after tomorrow|tomorrow|today|pozitri|zitra|dnes)\b/.test(text);
  if (/\b(?:day after tomorrow|pozitri)\b/.test(text)) date.setDate(date.getDate() + 2);
  else if (/\b(?:tomorrow|zitra)\b/.test(text)) date.setDate(date.getDate() + 1);

  const hit = clockOf(text);
  const part = /\b(?:evening|vecer)\b/.test(text) ? 19 : /\b(?:afternoon|odpoledne)\b/.test(text) ? 15 : /\b(?:morning|rano)\b/.test(text) ? 9 : null;
  if (!hit && part === null && !hasDay) return null;
  const hour = hit ? hit.hour : (part ?? 9);
  const minute = hit ? hit.minute : 0;
  date.setHours(hour, minute, 0, 0);
  if (!hasDay && (hit || part !== null) && date.getTime() <= now.getTime()) date.setDate(date.getDate() + 1);
  return date;
}

const SCHEDULE =
  /\b(?:day after tomorrow|tomorrow|today|dnes|zítra|zitra|pozítří|pozitri|morning|afternoon|evening|ráno|rano|odpoledne|večer|vecer)\b|\b(?:at|v)\s+\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?\b|\b\d{1,2}[:.]\d{2}\s*(?:am|pm)?\b|\b\d{1,2}\s*(?:am|pm|hod(?:in(?:y|u)?)?)\b/gi;

function cleanTitle(rest: string): string {
  return rest
    .replace(SCHEDULE, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.:–-]+|[\s,.:–-]+$/g, "")
    .replace(/^(?:to|about)\s+/i, "")
    .trim();
}

function reminderFrom(rest: string, locale: Locale): Intent {
  const when = resolveWhen(rest);
  const title = (cleanTitle(rest) || rest.trim()).slice(0, 140);
  const label = when
    ? when.toLocaleString(locale === "cs" ? "cs-CZ" : "en-US", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";
  return { kind: "reminder", title, when: label, at: when ? when.toISOString() : null };
}

function eventFrom(rest: string): Intent {
  const when = resolveWhen(rest);
  const title = (cleanTitle(rest) || rest.trim()).slice(0, 140);
  if (!when) return { kind: "event", title, date: "", time: "" };
  return { kind: "event", title, date: localDay(when), time: localTime(when) };
}

function appFromWord(word: string): SampleAppId | null {
  const folded = fold(word);
  if (folded.startsWith("nak") || folded === "shopping" || folded === "shop" || folded === "groceries") return "app-shop";
  if (folded.startsWith("nav") || folded === "habit" || folded === "habits") return "app-habits";
  if (
    folded === "focus" ||
    folded === "timer" ||
    folded.startsWith("soustred") ||
    folded.startsWith("casov") ||
    folded === "fokus"
  ) {
    return "app-focus";
  }
  return null;
}

function isOverview(text: string): boolean {
  const folded = fold(text).replace(/[?.!]+$/g, "").trim();
  return (
    /^(?:prehled|co mam(?: dnes)?|dnesek|overview|what do i have(?: today)?|what have i got(?: today)?|what'?s on today|whats on today)$/.test(folded) ||
    /^what do i have in (?:the |my )?pocket(?: right now)?$/.test(folded) ||
    /^what'?s in (?:the |my )?pocket$/.test(folded) ||
    /^co mam(?: ted)? v kapse$/.test(folded)
  );
}

export function interpret(raw: string, locale: Locale | string = "en"): Intent {
  const text = raw.trim().replace(/\s+/g, " ").slice(0, 400);
  const language: Locale = locale === "cs" ? "cs" : "en";
  if (!text) return { kind: "unknown" };
  if (isOverview(text)) return { kind: "overview" };

  const app = text.match(
    /^(?:open|launch|otevři|otevri|spusť|spust)\s+(shopping|shop|groceries|nákup|nakup|habits?|návyky|navyky|návyk|navyk|focus|timer|soustředění|soustredeni|časovač|casovac|fokus)$/i,
  );
  if (app) {
    const id = appFromWord(app[1] ?? "");
    if (id) return { kind: "app", id };
  }

  const ask = text.match(/^(?:ask|question|zeptej se|zeptej|otázka|otazka)\s+(.+)$/i);
  if (ask?.[1]?.trim()) return { kind: "ask", text: ask[1].trim().slice(0, 400) };

  const note = text.match(/^(?:note|add a note|poznámka|poznamka)\s*:?\s+(.+)$/i);
  if (note?.[1]?.trim()) {
    const body = note[1].trim().slice(0, 8000);
    const fallback = dict(language).defaults.note;
    const title = (body.split(/[.\n]/)[0] ?? fallback).trim().slice(0, 120) || fallback;
    return { kind: "note", title, body };
  }

  const event = text.match(/^(?:event|appointment|add an event|událost|udalost|schůzka|schuzka)\s*:?\s+(.+)$/i);
  if (event?.[1]?.trim()) return eventFrom(event[1]);

  const reminder = text.match(
    /^(?:remind(?:\s+me)?|set a reminder(?:\s+to)?|reminder|připomeň|pripomen|připomínka|pripominka)\s*(?:mi)?\s*:?\s+(.+)$/i,
  );
  if (reminder?.[1]?.trim()) return reminderFrom(reminder[1], language);

  return { kind: "unknown" };
}

export function intentFromSearch(params: URLSearchParams, locale: Locale | string = "en"): Intent | null {
  const language: Locale = locale === "cs" ? "cs" : "en";
  const action = fold(params.get("action") || params.get("akce") || "");
  const text = (params.get("text") || "").trim();
  const when = (params.get("when") || params.get("kdy") || "").trim();
  const name = (params.get("name") || params.get("title") || params.get("nazev") || "").trim();
  const day = (params.get("day") || params.get("date") || params.get("den") || "").trim();
  const time = (params.get("time") || params.get("cas") || "").trim();
  if (!action && !text && !name) return null;
  if (action === "prehled" || action === "overview") return { kind: "overview" };
  if (action === "pripomen" || action === "remind" || action === "reminder") {
    return reminderFrom([text, when].filter(Boolean).join(" "), language);
  }
  if (action === "poznamka" || action === "note") {
    const body = text || name;
    const fallback = dict(language).defaults.note;
    return { kind: "note", title: (name || body).slice(0, 120) || fallback, body: body.slice(0, 8000) };
  }
  if (action === "udalost" || action === "event") return eventFrom([name || text, day, time].filter(Boolean).join(" "));
  if (action === "veta" || action === "phrase" || action === "sentence" || text) return interpret(text, language);
  if (name) return interpret(name, language);
  return null;
}

export function describeDay(reminders: Reminder[], events: CalEvent[], now = new Date(), locale: Locale | string = "en"): string {
  const copy = dict(locale).day;
  const day = localDay(now);
  const open = reminders.filter((item) => !item.done).slice(0, 6);
  const today = events.filter((item) => item.date === day);
  const reminderText = open.length ? copy.reminders.replace("{items}", open.map((item) => item.title).join(", ")) : copy.noReminders;
  const eventText = today.length
    ? copy.today.replace("{items}", today.map((item) => `${item.time} ${item.title}`.trim()).join(", "))
    : copy.noEvents;
  return `${reminderText} ${eventText}`;
}

export function safeShortcutReturn(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "shortcuts:" || url.protocol === "workflow:") return url.toString();
  } catch {
    return null;
  }
  return null;
}

function icsStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function buildCalendar(events: CalEvent[], reminders: Reminder[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pocketto//Pocket", "CALSCALE:GREGORIAN"];
  const now = icsStamp(new Date());
  for (const event of events) {
    if (!event.date) continue;
    const [hour, minute] = (event.time || "09:00").split(":");
    const start = event.date.replace(/-/g, "") + `T${(hour ?? "09").padStart(2, "0")}${(minute ?? "00").padStart(2, "0")}00`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@pocketto`,
      `DTSTAMP:${now}`,
      `DTSTART:${start}`,
      `SUMMARY:${icsEscape(event.title)}`,
      "END:VEVENT",
    );
  }
  for (const item of reminders) {
    if (!item.at || item.done) continue;
    const start = new Date(item.at);
    if (Number.isNaN(start.getTime())) continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}@pocketto`,
      `DTSTAMP:${now}`,
      `DTSTART:${icsStamp(start)}`,
      `SUMMARY:${icsEscape(item.title)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Pocketto",
      "TRIGGER:-PT10M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  if (lines.length === 4) return "";
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadCalendar(body: string) {
  const blob = new Blob([body], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pocketto.ics";
  link.click();
  URL.revokeObjectURL(url);
}
