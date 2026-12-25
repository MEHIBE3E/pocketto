import type { NativeReminderSnapshot, Reminder, ReminderRepeat } from "@/lib/types";

const REPEATS = new Set<ReminderRepeat>(["none", "daily", "weekly", "weekdays"]);

export function stableNotifyId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 1_000_000_000) + 1000;
}

export function reminderNotifyId(reminder: Reminder): number {
  return reminder.notifyId && reminder.notifyId > 0 ? reminder.notifyId : stableNotifyId(reminder.id);
}

function asRepeat(value: unknown): ReminderRepeat {
  return typeof value === "string" && REPEATS.has(value as ReminderRepeat) ? (value as ReminderRepeat) : "none";
}

export function toNativeReminderSnapshots(reminders: Reminder[], notifyEnabled: boolean): NativeReminderSnapshot[] {
  if (!notifyEnabled) return [];
  const snapshots: NativeReminderSnapshot[] = [];
  for (const reminder of reminders) {
    if (!reminder.at) continue;
    const atEpochMs = Date.parse(reminder.at);
    if (!Number.isFinite(atEpochMs)) continue;
    snapshots.push({
      id: reminder.id,
      notifyId: reminderNotifyId(reminder),
      title: reminder.title,
      atEpochMs,
      repeat: asRepeat(reminder.repeat),
      whenLabel: reminder.when,
      done: Boolean(reminder.done),
    });
  }
  return snapshots;
}

export function applyNativeReminderSnapshot(
  reminders: Reminder[],
  snapshots: NativeReminderSnapshot[],
): Reminder[] {
  if (!snapshots.length) return reminders;
  const byId = new Map(snapshots.map((item) => [item.id, item]));
  let changed = false;
  const next = reminders.map((reminder) => {
    const snapshot = byId.get(reminder.id);
    if (!snapshot || snapshot.done) return reminder;
    const current = reminder.at ? Date.parse(reminder.at) : Number.NaN;
    if (!Number.isFinite(snapshot.atEpochMs)) return reminder;
    if (Number.isFinite(current) && snapshot.atEpochMs <= current) return reminder;
    changed = true;
    return {
      ...reminder,
      at: new Date(snapshot.atEpochMs).toISOString(),
      when: snapshot.whenLabel || reminder.when,
      done: false,
      notifyId: snapshot.notifyId || reminder.notifyId,
      repeat: snapshot.repeat ?? reminder.repeat,
    };
  });
  return changed ? next : reminders;
}
