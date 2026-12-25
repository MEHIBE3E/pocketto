import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyNativeReminderSnapshot, toNativeReminderSnapshots } from "./native-reminders.ts";
import type { Reminder } from "./types.ts";

describe("toNativeReminderSnapshots", () => {
  it("maps active reminders with a timestamp into native snapshots", () => {
    const reminders: Reminder[] = [
      {
        id: "r1",
        title: "Milk",
        when: "tomorrow 9:00",
        at: "2026-03-11T08:00:00.000Z",
        done: false,
        repeat: "daily",
        notifyId: 42,
      },
    ];
    const snapshots = toNativeReminderSnapshots(reminders, true);
    assert.equal(snapshots.length, 1);
    assert.deepEqual(snapshots[0], {
      id: "r1",
      notifyId: 42,
      title: "Milk",
      atEpochMs: Date.parse("2026-03-11T08:00:00.000Z"),
      repeat: "daily",
      whenLabel: "tomorrow 9:00",
      done: false,
    });
  });

  it("returns an empty list when notifications are off", () => {
    const reminders: Reminder[] = [
      { id: "r1", title: "Milk", when: "soon", at: "2026-03-11T08:00:00.000Z", done: false, notifyId: 1 },
    ];
    assert.deepEqual(toNativeReminderSnapshots(reminders, false), []);
  });
});

describe("applyNativeReminderSnapshot", () => {
  it("moves a repeating reminder forward when native already advanced it", () => {
    const reminders: Reminder[] = [
      {
        id: "r1",
        title: "Milk",
        when: "10. 3. 09:00",
        at: "2026-03-10T08:00:00.000Z",
        done: false,
        repeat: "daily",
        notifyId: 7,
      },
    ];
    const next = applyNativeReminderSnapshot(reminders, [
      {
        id: "r1",
        notifyId: 7,
        title: "Milk",
        atEpochMs: Date.parse("2026-03-11T08:00:00.000Z"),
        repeat: "daily",
        whenLabel: "11. 3. 09:00",
        done: false,
      },
    ]);
    assert.equal(next[0]?.at, "2026-03-11T08:00:00.000Z");
    assert.equal(next[0]?.when, "11. 3. 09:00");
    assert.equal(next[0]?.done, false);
  });

  it("leaves a reminder unchanged when native time is not newer", () => {
    const reminders: Reminder[] = [
      {
        id: "r1",
        title: "Milk",
        when: "soon",
        at: "2026-03-11T08:00:00.000Z",
        done: false,
        repeat: "daily",
        notifyId: 7,
      },
    ];
    const next = applyNativeReminderSnapshot(reminders, [
      {
        id: "r1",
        notifyId: 7,
        title: "Milk",
        atEpochMs: Date.parse("2026-03-11T08:00:00.000Z"),
        repeat: "daily",
        whenLabel: "soon",
        done: false,
      },
    ]);
    assert.equal(next[0]?.at, "2026-03-11T08:00:00.000Z");
    assert.equal(next[0]?.when, "soon");
  });
});
