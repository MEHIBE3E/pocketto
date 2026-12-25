import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildMorningBrief } from "./morning-brief.ts";
import type { CalEvent, Note, Reminder } from "./types.ts";

const now = new Date("2026-12-25T10:00:00");

const reminders: Reminder[] = [
  { id: "r-overdue", title: "Invoice", when: "yesterday", at: "2026-12-24T17:00:00", done: false },
  { id: "r-today", title: "Call mom", when: "10:30", at: "2026-12-25T10:30:00", done: false },
  { id: "r-done", title: "Done already", when: "09:00", at: "2026-12-25T09:00:00", done: true },
  { id: "r-later", title: "Next week", when: "later", at: "2026-12-30T09:00:00", done: false },
];

const events: CalEvent[] = [
  { id: "e-today", title: "Lunch", date: "2026-12-25", time: "12:30" },
  { id: "e-other", title: "Trip", date: "2026-12-28", time: "08:00" },
];

const notes: Note[] = [
  { id: "n1", title: "Oldest", body: "a", updatedAt: 1 },
  { id: "n2", title: "Middle", body: "b", updatedAt: 2 },
  { id: "n3", title: "Newest", body: "c", updatedAt: 3 },
];

describe("buildMorningBrief", () => {
  it("returns an empty day when nothing is due today and nothing is overdue", () => {
    const brief = buildMorningBrief({ reminders: [], events: [], notes: [] }, now);
    assert.equal(brief.empty, true);
    assert.equal(brief.overdue.length, 0);
    assert.equal(brief.todayReminders.length, 0);
    assert.equal(brief.todayEvents.length, 0);
  });

  it("separates overdue reminders from today's reminders", () => {
    const brief = buildMorningBrief({ reminders, events, notes }, now);
    assert.deepEqual(
      brief.overdue.map((item) => item.id),
      ["r-overdue"],
    );
    assert.deepEqual(
      brief.todayReminders.map((item) => item.id),
      ["r-today"],
    );
    assert.equal(brief.empty, false);
  });

  it("includes today's events and at most two newest notes", () => {
    const brief = buildMorningBrief({ reminders, events, notes }, now);
    assert.deepEqual(
      brief.todayEvents.map((item) => item.id),
      ["e-today"],
    );
    assert.deepEqual(
      brief.recentNotes.map((item) => item.id),
      ["n3", "n2"],
    );
  });
});
