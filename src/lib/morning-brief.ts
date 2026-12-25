import type { CalEvent, MorningBrief, Note, Reminder } from "@/lib/types";

export type MorningBriefSource = {
  reminders: Reminder[];
  events: CalEvent[];
  notes: Note[];
};

function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function reminderDay(reminder: Reminder): string | null {
  if (!reminder.at) return null;
  const date = new Date(reminder.at);
  if (Number.isNaN(date.getTime())) return null;
  return localDay(date);
}

export function buildMorningBrief(source: MorningBriefSource, now = new Date()): MorningBrief {
  const today = localDay(now);
  const open = source.reminders.filter((item) => !item.done);
  const overdue = open
    .filter((item) => {
      if (!item.at) return false;
      const at = new Date(item.at);
      if (Number.isNaN(at.getTime())) return false;
      return at.getTime() < now.getTime() && localDay(at) < today;
    })
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const todayReminders = open
    .filter((item) => reminderDay(item) === today)
    .sort((a, b) => String(a.at ?? "").localeCompare(String(b.at ?? "")));
  const todayEvents = source.events
    .filter((item) => item.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));
  const recentNotes = [...source.notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 2);
  return {
    empty: overdue.length === 0 && todayReminders.length === 0 && todayEvents.length === 0,
    overdue,
    todayReminders,
    todayEvents,
    recentNotes,
  };
}

export function morningBriefPrompt(brief: MorningBrief, locale: string): string {
  const lines = [
    locale === "cs" ? "Shrň dnešní přehled do 3–4 krátkých odrážek." : "Summarize today’s overview in 3–4 short bullets.",
    `Overdue: ${brief.overdue.map((item) => item.title).join("; ") || "—"}`,
    `Today reminders: ${brief.todayReminders.map((item) => `${item.title} ${item.when}`.trim()).join("; ") || "—"}`,
    `Today events: ${brief.todayEvents.map((item) => `${item.time} ${item.title}`.trim()).join("; ") || "—"}`,
    `Recent notes: ${brief.recentNotes.map((item) => item.title).join("; ") || "—"}`,
  ];
  return lines.join("\n");
}
