import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseBackupShortcuts,
  parseShortcutAiResponse,
  runShortcut,
  shortcutTemplates,
  validateShortcutDraft,
  type ShortcutRuntime,
} from "./shortcuts.ts";
import type { Shortcut } from "./types.ts";

function draft(overrides: Record<string, unknown> = {}) {
  return {
    name: "Morning",
    enabled: true,
    trigger: { kind: "manual" },
    actions: [{ id: "a1", kind: "daily_overview" }],
    ...overrides,
  };
}

function memoryRuntime(options?: { keyed?: boolean }): ShortcutRuntime & { log: unknown[]; writes: string[] } {
  const log: unknown[] = [];
  const writes: string[] = [];
  return {
    log,
    writes,
    locale: "en",
    hasApiKey: Boolean(options?.keyed),
    addReminder(title) {
      writes.push(`reminder:${title}`);
    },
    completeReminder(matchTitle) {
      writes.push(`complete:${matchTitle}`);
      return true;
    },
    addNote(title, body) {
      writes.push(`note:${title}:${body}`);
    },
    addEvent(title) {
      writes.push(`event:${title}`);
    },
    dailyOverview() {
      return "overview";
    },
    openApp(appId) {
      writes.push(`app:${appId}`);
      return true;
    },
    async runAi(prompt) {
      writes.push(`ai:${prompt}`);
      return "ai-result";
    },
    notify(title, body) {
      writes.push(`notify:${title}:${body}`);
    },
    openUrl(url) {
      writes.push(`url:${url}`);
    },
    recordRun(entry) {
      log.push(entry);
    },
  };
}

describe("validateShortcutDraft", () => {
  it("accepts an allowlisted manual shortcut", () => {
    const result = validateShortcutDraft(draft());
    assert.equal(result.ok, true);
  });

  it("rejects more than 8 steps", () => {
    const actions = Array.from({ length: 9 }, (_, index) => ({ id: `a${index}`, kind: "daily_overview" }));
    const result = validateShortcutDraft(draft({ actions }));
    assert.equal(result.ok, false);
  });

  it("blocks javascript and intent URLs", () => {
    const js = validateShortcutDraft(
      draft({ actions: [{ id: "a1", kind: "open_url", url: "javascript:alert(1)" }] }),
    );
    const intent = validateShortcutDraft(
      draft({ actions: [{ id: "a1", kind: "open_url", url: "intent://scan" }] }),
    );
    assert.equal(js.ok, false);
    assert.equal(intent.ok, false);
  });

  it("rejects unsupported SMS and Wi-Fi actions", () => {
    const sms = validateShortcutDraft(draft({ actions: [{ id: "a1", kind: "send_sms", body: "hi" }] }));
    const wifi = validateShortcutDraft(draft({ actions: [{ id: "a1", kind: "toggle_wifi" }] }));
    assert.equal(sms.ok, false);
    assert.equal(wifi.ok, false);
    if (!sms.ok) assert.match(sms.reason, /sms|unsupported|allow/i);
  });
});

describe("runShortcut", () => {
  const shortcut: Shortcut = {
    id: "s1",
    name: "Morning",
    enabled: true,
    trigger: { kind: "manual" },
    actions: [
      { id: "a1", kind: "create_note", title: "Hi", body: "Body" },
      { id: "a2", kind: "open_url", url: "https://example.com", label: "Example" },
    ],
    createdAt: 1,
    updatedAt: 1,
  };

  it("reports dry-run steps without writing", async () => {
    const runtime = memoryRuntime();
    const result = await runShortcut(shortcut, { dryRun: true, runtime });
    assert.equal(result.ok, true);
    assert.equal(result.steps.every((step) => step.status === "ok" || step.status === "waiting"), true);
    assert.deepEqual(runtime.writes, []);
  });

  it("refuses open_url without a confirmation callback", async () => {
    const runtime = memoryRuntime();
    const result = await runShortcut(shortcut, { runtime });
    assert.equal(result.ok, false);
    assert.equal(runtime.writes.includes("url:https://example.com"), false);
    assert.equal(runtime.log.length, 1);
  });

  it("fails ai_prompt cleanly when no API key is stored", async () => {
    const runtime = memoryRuntime({ keyed: false });
    const aiShortcut: Shortcut = {
      ...shortcut,
      actions: [{ id: "a1", kind: "ai_prompt", prompt: "Summarize", output: "note" }],
    };
    const result = await runShortcut(aiShortcut, { runtime });
    assert.equal(result.ok, false);
    assert.match(result.steps[0]?.detail ?? "", /key|klíč/i);
  });

  it("records shortcutId and ok in the run log", async () => {
    const runtime = memoryRuntime();
    const simple: Shortcut = {
      ...shortcut,
      actions: [{ id: "a1", kind: "notify", title: "Hi", body: "There" }],
    };
    const result = await runShortcut(simple, { runtime });
    assert.equal(result.ok, true);
    assert.deepEqual(runtime.log[0], {
      shortcutId: "s1",
      phrase: "Morning",
      summary: result.summary,
      ok: true,
    });
  });
});

describe("parseBackupShortcuts", () => {
  it("loads an empty list when older backups omit shortcuts", () => {
    assert.deepEqual(parseBackupShortcuts(undefined), []);
  });

  it("skips invalid shortcuts and keeps valid ones", () => {
    const parsed = parseBackupShortcuts([
      {
        id: "ok",
        name: "Good",
        enabled: true,
        trigger: { kind: "manual" },
        actions: [{ id: "a1", kind: "daily_overview" }],
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: "bad",
        name: "SMS",
        enabled: true,
        trigger: { kind: "manual" },
        actions: [{ id: "a1", kind: "send_sms" }],
        createdAt: 1,
        updatedAt: 1,
      },
    ]);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0]?.id, "ok");
  });
});

describe("parseShortcutAiResponse", () => {
  it("validates model JSON through the draft validator", () => {
    const result = parseShortcutAiResponse(
      JSON.stringify({
        name: "Note share",
        enabled: true,
        trigger: { kind: "share_text" },
        actions: [{ id: "a1", kind: "create_note", title: "Shared", body: "" }],
      }),
    );
    assert.equal(result.ok, true);
  });

  it("rejects unsupported model output instead of keeping it", () => {
    const result = parseShortcutAiResponse(
      JSON.stringify({
        name: "Call",
        enabled: true,
        trigger: { kind: "manual" },
        actions: [{ id: "a1", kind: "place_call", number: "123" }],
      }),
    );
    assert.equal(result.ok, false);
  });
});

describe("shortcutTemplates", () => {
  it("ships five templates that pass validation", () => {
    const templates = shortcutTemplates("en");
    assert.equal(templates.length, 5);
    for (const item of templates) {
      assert.equal(validateShortcutDraft(item).ok, true);
    }
  });
});
