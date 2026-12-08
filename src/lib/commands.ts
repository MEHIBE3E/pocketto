import type { CalEvent, Reminder } from "@/lib/types";

export type Intent =
  | { kind: "reminder"; title: string; when: string; at: string | null }
  | { kind: "note"; title: string; body: string }
  | { kind: "event"; title: string; date: string; time: string }
  | { kind: "overview" }
  | { kind: "ask"; text: string }
  | { kind: "app"; id: string; name: string }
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
  const hasDay = /\b(?:pozitri|zitra|dnes)\b/.test(text);
  if (/\bpozitri\b/.test(text)) date.setDate(date.getDate() + 2);
  else if (/\bzitra\b/.test(text)) date.setDate(date.getDate() + 1);

  const clock = text.match(/\b(\d{1,2})[:.](\d{2})\b/);
  const verbal = text.match(/\bv\s+(\d{1,2})\b/);
  const hod = text.match(/\b(\d{1,2})\s*hod/);
  const hit = clock ?? (verbal ? [verbal[0], verbal[1], "0"] : hod ? [hod[0], hod[1], "0"] : null);
  if (!hit && !hasDay) return null;
  const hour = hit ? Number(hit[1]) : 9;
  const minute = hit ? Number(hit[2]) : 0;
  if (hour > 23 || minute > 59) return null;
  date.setHours(hour, minute, 0, 0);
  if (!hasDay && hit && date.getTime() <= now.getTime()) date.setDate(date.getDate() + 1);
  return date;
}

const SCHEDULE =
  /\b(?:dnes|zítra|zitra|pozítří|pozitri)\b|\bv\s+\d{1,2}(?:[:.]\d{2})?\b|\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}\s*hod(?:in(?:y|u)?)?\b/gi;

function cleanTitle(rest: string): string {
  return rest
    .replace(SCHEDULE, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.:–-]+|[\s,.:–-]+$/g, "")
    .trim();
}

function reminderFrom(rest: string): Intent {
  const when = resolveWhen(rest);
  const title = (cleanTitle(rest) || rest.trim()).slice(0, 140);
  const label = when
    ? when.toLocaleString("cs-CZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";
  return { kind: "reminder", title, when: label, at: when ? when.toISOString() : null };
}

function eventFrom(rest: string): Intent {
  const when = resolveWhen(rest);
  const title = (cleanTitle(rest) || rest.trim()).slice(0, 140);
  if (!when) return { kind: "event", title, date: "", time: "" };
  return { kind: "event", title, date: localDay(when), time: localTime(when) };
}

export function interpret(raw: string): Intent {
  const text = raw.trim().replace(/\s+/g, " ").slice(0, 400);
  if (!text) return { kind: "unknown" };
  if (/^(přehled|prehled|co mám( dnes)?|co mam( dnes)?|dnešek|dnesek)$/i.test(text)) return { kind: "overview" };

  const app = text.match(
    /^(?:otevři|otevri|spusť|spust)\s+(nákup|nakup|návyky|navyky|návyk|navyk|soustředění|soustredeni|časovač|casovac|fokus)$/i,
  );
  if (app) {
    const word = fold(app[1] ?? "");
    if (word.startsWith("nak")) return { kind: "app", id: "app-shop", name: "Nákup" };
    if (word.startsWith("nav")) return { kind: "app", id: "app-habits", name: "Návyky" };
    return { kind: "app", id: "app-focus", name: "Soustředění" };
  }

  const ask = text.match(/^(?:zeptej se|zeptej|otázka|otazka)\s+(.+)$/i);
  if (ask?.[1]?.trim()) return { kind: "ask", text: ask[1].trim().slice(0, 400) };

  const note = text.match(/^(?:poznámka|poznamka)\s*:?\s+(.+)$/i);
  if (note?.[1]?.trim()) {
    const body = note[1].trim().slice(0, 8000);
    const title = (body.split(/[.\n]/)[0] ?? "Poznámka").trim().slice(0, 120) || "Poznámka";
    return { kind: "note", title, body };
  }

  const event = text.match(/^(?:událost|udalost|schůzka|schuzka)\s*:?\s+(.+)$/i);
  if (event?.[1]?.trim()) return eventFrom(event[1]);

  const reminder = text.match(/^(?:připomeň|pripomen|připomínka|pripominka)\s*(?:mi)?\s*:?\s+(.+)$/i);
  if (reminder?.[1]?.trim()) return reminderFrom(reminder[1]);

  return { kind: "unknown" };
}

export function intentFromSearch(params: URLSearchParams): Intent | null {
  const action = fold(params.get("akce") || "");
  const text = (params.get("text") || "").trim();
  const when = (params.get("kdy") || "").trim();
  const name = (params.get("nazev") || "").trim();
  const day = (params.get("den") || "").trim();
  const time = (params.get("cas") || "").trim();
  if (!action && !text && !name) return null;
  if (action === "prehled") return { kind: "overview" };
  if (action === "pripomen") return reminderFrom([text, when].filter(Boolean).join(" "));
  if (action === "poznamka") {
    const body = text || name;
    return { kind: "note", title: (name || body).slice(0, 120) || "Poznámka", body: body.slice(0, 8000) };
  }
  if (action === "udalost") return eventFrom([name || text, day, time].filter(Boolean).join(" "));
  if (action === "veta" || text) return interpret(text);
  if (name) return interpret(name);
  return null;
}

export function describeDay(reminders: Reminder[], events: CalEvent[], now = new Date()): string {
  const day = localDay(now);
  const open = reminders.filter((item) => !item.done).slice(0, 6);
  const today = events.filter((item) => item.date === day);
  const reminderText = open.length
    ? `Připomínky: ${open.map((item) => item.title).join(", ")}.`
    : "Žádná otevřená připomínka.";
  const eventText = today.length
    ? `Dnes: ${today.map((item) => `${item.time} ${item.title}`.trim()).join(", ")}.`
    : "Dnes žádná událost.";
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
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kapsa//CS", "CALSCALE:GREGORIAN"];
  const now = icsStamp(new Date());
  for (const event of events) {
    if (!event.date) continue;
    const [hour, minute] = (event.time || "09:00").split(":");
    const start = event.date.replace(/-/g, "") + `T${(hour ?? "09").padStart(2, "0")}${(minute ?? "00").padStart(2, "0")}00`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@kapsa`,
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
      `UID:${item.id}@kapsa`,
      `DTSTAMP:${now}`,
      `DTSTART:${icsStamp(start)}`,
      `SUMMARY:${icsEscape(item.title)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Kapsa",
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
  link.download = "kapsa.ics";
  link.click();
  URL.revokeObjectURL(url);
}
