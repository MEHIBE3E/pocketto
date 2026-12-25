import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nextReminderAt } from "./reminders.ts";

describe("nextReminderAt", () => {
  it("returns null for one-shot reminders", () => {
    assert.equal(nextReminderAt("2026-03-10T09:00:00.000Z", "none", new Date("2026-03-10T08:00:00.000Z")), null);
  });

  it("advances a daily reminder by one day", () => {
    const next = nextReminderAt("2026-03-10T09:00:00.000Z", "daily", new Date("2026-03-10T09:00:00.000Z"));
    assert.equal(next, "2026-03-11T09:00:00.000Z");
  });

  it("advances a weekly reminder by seven days", () => {
    const next = nextReminderAt("2026-03-10T09:00:00.000Z", "weekly", new Date("2026-03-10T09:00:00.000Z"));
    assert.equal(next, "2026-03-17T09:00:00.000Z");
  });

  it("skips the weekend for weekday reminders", () => {
    // Friday 2026-03-13 09:00 UTC
    const next = nextReminderAt("2026-03-13T09:00:00.000Z", "weekdays", new Date("2026-03-13T09:00:00.000Z"));
    assert.equal(next, "2026-03-16T09:00:00.000Z");
  });

  it("skips missed occurrences until the next future slot", () => {
    const next = nextReminderAt("2026-03-10T09:00:00.000Z", "daily", new Date("2026-03-12T10:00:00.000Z"));
    assert.equal(next, "2026-03-13T09:00:00.000Z");
  });
});
