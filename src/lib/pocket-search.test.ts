import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { searchPocket } from "./pocket-search.ts";
import type { CalEvent, Note, Reminder } from "./types.ts";

const reminders: Reminder[] = [
  { id: "r1", title: "Zavolat mámě", when: "10:30", done: false },
  { id: "r2", title: "Buy milk", when: "today", done: false },
];

const notes: Note[] = [
  {
    id: "n1",
    title: "Prosinec",
    body: "faktury",
    updatedAt: 1,
    attachments: [{ id: "a1", kind: "pdf", name: "faktura-prosinec.pdf", mime: "application/pdf", size: 1200 }],
  },
  { id: "n2", title: "Nápady", body: "widget", updatedAt: 2 },
];

const events: CalEvent[] = [{ id: "e1", title: "Rodinný oběd", date: "2026-12-25", time: "12:30" }];

describe("searchPocket", () => {
  it("matches Czech text without requiring diacritics", () => {
    const hits = searchPocket({ reminders, notes, events }, "mam", "all");
    assert.equal(hits.some((hit) => hit.id === "r1"), true);
    const lunch = searchPocket({ reminders, notes, events }, "obed", "all");
    assert.equal(lunch.some((hit) => hit.id === "e1"), true);
  });

  it("finds a note by attachment file name and labels the hit", () => {
    const hits = searchPocket({ reminders, notes, events }, "faktura-prosinec", "all");
    const note = hits.find((hit) => hit.id === "n1");
    assert.ok(note);
    assert.equal(note?.kind, "note");
    assert.equal(note?.attachmentName, "faktura-prosinec.pdf");
  });

  it("filters hits by reminder, note, and calendar chips", () => {
    const all = searchPocket({ reminders, notes, events }, "", "all");
    assert.equal(all.length, 5);
    assert.equal(searchPocket({ reminders, notes, events }, "", "reminder").every((hit) => hit.kind === "reminder"), true);
    assert.equal(searchPocket({ reminders, notes, events }, "", "note").length, 2);
    assert.equal(searchPocket({ reminders, notes, events }, "", "event").length, 1);
  });
});
