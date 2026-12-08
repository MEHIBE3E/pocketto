import type { ReminderRepeat } from "@/lib/types";

export function nextReminderAt(iso: string, repeat: ReminderRepeat, now = new Date()): string | null {
  if (repeat === "none") return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const advance = () => {
    if (repeat === "daily") {
      date.setDate(date.getDate() + 1);
      return;
    }
    if (repeat === "weekly") {
      date.setDate(date.getDate() + 7);
      return;
    }
    do {
      date.setDate(date.getDate() + 1);
    } while (date.getDay() === 0 || date.getDay() === 6);
  };

  advance();
  while (date.getTime() <= now.getTime()) advance();
  return date.toISOString();
}

export function notifyKey(id: string, at: string | null | undefined): string {
  return `${id}@${at ?? "none"}`;
}
