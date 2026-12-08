import { resolveWhen } from "@/lib/commands";
import type { Caps, MiniApp, PocketData, ToolName } from "@/lib/types";

export type ToolEffect = {
  ok: boolean;
  summary: string;
  appId?: string;
  patch?: Partial<PocketData>;
};

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function fail(summary: string): ToolEffect {
  return { ok: false, summary };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (ch) => {
    if (ch === "&") return "&" + "amp;";
    if (ch === "<") return "&" + "lt;";
    if (ch === ">") return "&" + "gt;";
    return "&" + "quot;";
  });
}

function normalizeHtml(html: string, name: string): string {
  const trimmed = html.trim();
  if (/<html[\s>]/i.test(trimmed)) return trimmed;
  const safe = escapeHtml(name);
  return `<!DOCTYPE html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${safe}</title></head><body>${trimmed}</body></html>`;
}

export function parseToolArgs(raw: string): Record<string, unknown> {
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return value as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function applyTool(
  data: PocketData,
  caps: Caps,
  name: string,
  args: Record<string, unknown>,
): ToolEffect {
  switch (name as ToolName) {
    case "create_reminder": {
      if (!caps.reminders) return fail("Připomínky jsou vypnuté.");
      const title = text(args.title, 140);
      if (!title) return fail("Chybí text připomínky.");
      const when = text(args.when, 80);
      const explicit = text(args.at, 40);
      const resolved = explicit ? new Date(explicit) : resolveWhen(when);
      const at = resolved && !Number.isNaN(resolved.getTime()) ? resolved.toISOString() : null;
      const item = { id: crypto.randomUUID(), title, when, at, done: false };
      return {
        ok: true,
        summary: `Uložena připomínka: ${title}${when ? ` (${when})` : ""}.`,
        patch: { reminders: [item, ...data.reminders].slice(0, 100) },
      };
    }
    case "complete_reminder": {
      if (!caps.reminders) return fail("Připomínky jsou vypnuté.");
      const title = text(args.title, 140).toLowerCase();
      const id = text(args.id, 80);
      const index = data.reminders.findIndex(
        (item) =>
          (id && item.id === id) ||
          (title && (item.title.toLowerCase() === title || (title.length > 3 && item.title.toLowerCase().includes(title)))),
      );
      if (index < 0) return fail("Taková připomínka v kapse není.");
      const next = data.reminders.map((item, i) => (i === index ? { ...item, done: true } : item));
      return {
        ok: true,
        summary: `Hotovo: ${next[index]?.title ?? title}.`,
        patch: { reminders: next },
      };
    }
    case "create_note": {
      if (!caps.notes) return fail("Poznámky jsou vypnuté.");
      const title = text(args.title, 120);
      const body = text(args.body, 8000);
      if (!title && !body) return fail("Poznámka je prázdná.");
      const note = {
        id: crypto.randomUUID(),
        title: title || "Poznámka",
        body,
        updatedAt: Date.now(),
      };
      return {
        ok: true,
        summary: `Uložena poznámka: ${note.title}.`,
        patch: { notes: [note, ...data.notes].slice(0, 80) },
      };
    }
    case "create_event": {
      if (!caps.calendar) return fail("Kalendář je vypnutý.");
      const title = text(args.title, 140);
      if (!title) return fail("Chybí název události.");
      const date = text(args.date, 32);
      const time = text(args.time, 16);
      const event = { id: crypto.randomUUID(), title, date, time };
      const events = [...data.events, event].sort((a, b) =>
        `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
      );
      return {
        ok: true,
        summary: `Uložena událost: ${title}${date ? ` (${date}${time ? ` ${time}` : ""})` : ""}.`,
        patch: { events: events.slice(0, 100) },
      };
    }
    case "build_mini_app": {
      if (!caps.miniapps) return fail("Miniaplikace jsou vypnuté.");
      const nameText = text(args.name, 60) || "Miniaplikace";
      const description = text(args.description, 200);
      const html = typeof args.html === "string" ? args.html.slice(0, 40_000) : "";
      if (html.trim().length < 20) return fail("HTML miniaplikace je prázdné.");
      if (/https?:\/\//i.test(html)) return fail("Miniaplikace nesmí odkazovat ven.");
      const app: MiniApp = {
        id: crypto.randomUUID(),
        name: nameText,
        description: description || "Vytvořeno v rozhovoru.",
        html: normalizeHtml(html, nameText),
        pinned: false,
        builtin: false,
        createdAt: Date.now(),
      };
      return {
        ok: true,
        summary: `Miniaplikace ${nameText} je v Aplikacích.`,
        appId: app.id,
        patch: { apps: [app, ...data.apps].slice(0, 40) },
      };
    }
    default:
      return fail("Neznámý nástroj.");
  }
}
