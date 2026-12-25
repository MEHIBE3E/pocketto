import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { beginShortcutRun, endShortcutRun, isShortcutRunInFlight } from "./shortcut-run-lock.ts";

describe("shortcut run lock", () => {
  it("blocks a second start of the same shortcut until the first run finishes", async () => {
    const id = "sched-1";
    assert.equal(beginShortcutRun(id), true);
    assert.equal(isShortcutRunInFlight(id), true);
    assert.equal(beginShortcutRun(id), false);

    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const first = pending.then(() => {
      endShortcutRun(id);
    });

    assert.equal(beginShortcutRun(id), false);
    release();
    await first;
    assert.equal(isShortcutRunInFlight(id), false);
    assert.equal(beginShortcutRun(id), true);
    endShortcutRun(id);
  });
});
