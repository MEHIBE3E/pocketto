import { createServerFn } from "@tanstack/react-start";
import { interpret } from "@/lib/commands";
import { dict, fill, type Locale } from "@/lib/i18n";
import { sampleName } from "@/lib/sample-apps";
import type { AgentCall, AgentResult, TurnInput } from "@/lib/types";

const TOOL_NAMES = new Set([
  "create_reminder",
  "complete_reminder",
  "create_note",
  "create_event",
  "build_mini_app",
]);

function languageOf(value: unknown): Locale {
  return value === "cs" ? "cs" : "en";
}

function catalog(locale: Locale): Record<string, object> {
  const copy = dict(locale).tools;
  return {
    create_reminder: {
      type: "function",
      function: {
        name: "create_reminder",
        description: copy.createReminder.description,
        parameters: {
          type: "object",
          additionalProperties: false,
          properties: {
            title: { type: "string" },
            when: { type: "string", description: copy.createReminder.when },
          },
          required: ["title"],
        },
      },
    },
    complete_reminder: {
      type: "function",
      function: {
        name: "complete_reminder",
        description: copy.completeReminder.description,
        parameters: {
          type: "object",
          additionalProperties: false,
          properties: { title: { type: "string" }, id: { type: "string" } },
          required: ["title"],
        },
      },
    },
    create_note: {
      type: "function",
      function: {
        name: "create_note",
        description: copy.createNote.description,
        parameters: {
          type: "object",
          additionalProperties: false,
          properties: { title: { type: "string" }, body: { type: "string" } },
          required: ["title", "body"],
        },
      },
    },
    create_event: {
      type: "function",
      function: {
        name: "create_event",
        description: copy.createEvent.description,
        parameters: {
          type: "object",
          additionalProperties: false,
          properties: {
            title: { type: "string" },
            date: { type: "string", description: copy.createEvent.date },
            time: { type: "string", description: copy.createEvent.time },
          },
          required: ["title", "date"],
        },
      },
    },
    build_mini_app: {
      type: "function",
      function: {
        name: "build_mini_app",
        description: copy.buildMiniApp.description,
        parameters: {
          type: "object",
          additionalProperties: false,
          properties: {
            name: { type: "string" },
            description: { type: "string" },
            html: { type: "string", description: copy.buildMiniApp.html },
          },
          required: ["name", "html"],
        },
      },
    },
  };
}

const hits: number[] = [];

function allowCall(): boolean {
  const now = Date.now();
  while (hits.length && now - hits[0]! > 60_000) hits.shift();
  if (hits.length >= 24) return false;
  hits.push(now);
  return true;
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function parseTurn(input: unknown): TurnInput | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<TurnInput>;
  const persona = raw.persona;
  if (!persona || typeof persona !== "object") return null;
  const kind = persona.kind === "bot" || persona.kind === "team" ? persona.kind : "kapsa";
  const history = Array.isArray(raw.history) ? raw.history : [];
  const tools = Array.isArray(raw.tools)
    ? raw.tools.filter((name): name is string => typeof name === "string" && TOOL_NAMES.has(name)).slice(0, 6)
    : [];
  let toolRound: TurnInput["toolRound"] = null;
  if (raw.toolRound && typeof raw.toolRound === "object") {
    const calls = Array.isArray(raw.toolRound.calls) ? raw.toolRound.calls.slice(0, 4) : [];
    const results = Array.isArray(raw.toolRound.results) ? raw.toolRound.results.slice(0, 4) : [];
    toolRound = {
      assistantText: clip(raw.toolRound.assistantText, 2000),
      calls: calls
        .map((call, index) => ({
          id: clip(call?.id, 80) || `call_${index}`,
          name: TOOL_NAMES.has(clip(call?.name, 40)) ? clip(call?.name, 40) : "",
          arguments: clip(call?.arguments, 8000),
        }))
        .filter((call) => call.name),
      results: results.map((result, index) => ({
        id: clip(result?.id, 80) || `call_${index}`,
        content: clip(result?.content, 2000),
      })),
    };
  }
  return {
    persona: {
      kind,
      name: clip(persona.name, 40) || "Pocketto",
      role: clip(persona.role, 40),
      brief: clip(persona.brief, 600),
      roster: Array.isArray(persona.roster)
        ? persona.roster.slice(0, 8).map((bot) => ({
            name: clip(bot?.name, 40),
            role: clip(bot?.role, 40),
            brief: clip(bot?.brief, 400),
          }))
        : [],
    },
    history: history
      .filter((item) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
      .slice(-16)
      .map((item) => ({ role: item.role, content: item.content.slice(0, 4000) })),
    context: clip(raw.context, 3500),
    tools,
    toolRound,
    locale: languageOf(raw.locale),
  };
}

function localTurn(input: TurnInput): AgentResult {
  const copy = dict(input.locale).agent;
  if (input.toolRound) {
    const text = input.toolRound.results.map((result) => result.content).filter(Boolean).join(" ") || copy.saved;
    return { ok: true, kind: "message", text };
  }
  const last = [...input.history].reverse().find((item) => item.role === "user")?.content ?? "";
  const intent = interpret(last, input.locale);
  const call = (name: string, args: Record<string, unknown>): AgentResult => ({
    ok: true,
    kind: "tools",
    text: "",
    calls: [{ id: "local_1", name, arguments: JSON.stringify(args) }],
  });
  if (intent.kind === "reminder" && input.tools.includes("create_reminder")) {
    return call("create_reminder", { title: intent.title, when: last });
  }
  if (intent.kind === "note" && input.tools.includes("create_note")) {
    return call("create_note", { title: intent.title, body: intent.body });
  }
  if (intent.kind === "event" && input.tools.includes("create_event")) {
    return call("create_event", { title: intent.title, date: intent.date, time: intent.time });
  }
  if (intent.kind === "overview") {
    return { ok: true, kind: "message", text: input.context || copy.emptyPocket };
  }
  if (intent.kind === "app") {
    const name = sampleName(intent.id, input.locale) ?? intent.id;
    return { ok: true, kind: "message", text: fill(copy.appWhere, { name, open: name.toLowerCase() }) };
  }
  if (/miniaplikac|mini-?\s?app/i.test(last)) {
    return { ok: true, kind: "message", text: copy.needKey };
  }
  return { ok: true, kind: "message", text: copy.offline };
}

function systemText(input: TurnInput): string {
  const copy = dict(input.locale).agent;
  const roster =
    input.persona.kind === "team"
      ? input.persona.roster.map((bot) => `${bot.name} (${bot.role}): ${bot.brief}`).join("\n")
      : "";
  return [
    fill(copy.youAre, { name: input.persona.name, role: input.persona.role || "agent" }),
    input.persona.brief,
    roster ? `${copy.team}\n${roster}` : "",
    copy.reply,
    input.context,
  ]
    .filter(Boolean)
    .join("\n\n");
}

async function remoteTurn(input: TurnInput, key: string): Promise<AgentResult> {
  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: systemText(input) },
    ...input.history.map((item) => ({ role: item.role, content: item.content })),
  ];
  if (input.toolRound) {
    messages.push({
      role: "assistant",
      content: input.toolRound.assistantText || null,
      tool_calls: input.toolRound.calls.map((call) => ({
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.arguments },
      })),
    });
    for (const result of input.toolRound.results) {
      messages.push({ role: "tool", tool_call_id: result.id, content: result.content });
    }
  }
  const tools = input.tools.map((name) => catalog(languageOf(input.locale))[name]).filter(Boolean);
  const response = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.XAI_MODEL || "grok-4",
      temperature: 0.3,
      messages,
      tools: tools.length ? tools : undefined,
      tool_choice: tools.length ? "auto" : undefined,
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    return {
      ok: false,
      error: fill(dict(input.locale).agent.modelStatus, { status: response.status, detail: detail.slice(0, 180) }),
    };
  }
  const payload = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }>;
      };
    }>;
  };
  const message = payload.choices?.[0]?.message;
  const text = typeof message?.content === "string" ? message.content.trim() : "";
  const calls: AgentCall[] = (message?.tool_calls ?? [])
    .map((call, index) => ({
      id: clip(call.id, 80) || `call_${index}`,
      name: TOOL_NAMES.has(clip(call.function?.name, 40)) ? clip(call.function?.name, 40) : "",
      arguments: clip(call.function?.arguments, 8000) || "{}",
    }))
    .filter((call) => call.name)
    .slice(0, 4);
  if (calls.length) return { ok: true, kind: "tools", text, calls };
  return { ok: true, kind: "message", text: text || dict(input.locale).agent.done };
}

export const agentTurn = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const parsed = parseTurn(input);
    if (!parsed) throw new Error(dict(languageOf((input as { locale?: unknown } | null)?.locale)).agent.invalid);
    return parsed;
  })
  .handler(async ({ data }): Promise<AgentResult> => {
    const copy = dict(data.locale).agent;
    if (!allowCall()) return { ok: false, error: copy.rate };
    const key = process.env.XAI_API_KEY?.trim();
    if (!key) return localTurn(data);
    try {
      return await remoteTurn(data, key);
    } catch (error) {
      const message = error instanceof Error ? error.message : copy.modelSilent;
      return { ok: false, error: message };
    }
  });
