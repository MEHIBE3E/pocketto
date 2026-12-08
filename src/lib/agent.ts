import { createServerFn } from "@tanstack/react-start";
import { interpret } from "@/lib/commands";
import type { AgentCall, AgentResult, TurnInput } from "@/lib/types";

const TOOL_NAMES = new Set([
  "create_reminder",
  "complete_reminder",
  "create_note",
  "create_event",
  "build_mini_app",
]);

const CATALOG: Record<string, object> = {
  create_reminder: {
    type: "function",
    function: {
      name: "create_reminder",
      description: "Uloží připomínku do místní kapsy v prohlížeči.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          when: { type: "string", description: "Kdy, volným textem. Třeba zítra 9:00." },
        },
        required: ["title"],
      },
    },
  },
  complete_reminder: {
    type: "function",
    function: {
      name: "complete_reminder",
      description: "Označí připomínku jako hotovou.",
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
      description: "Uloží poznámku do místní kapsy.",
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
      description: "Uloží událost do místního kalendáře.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          date: { type: "string", description: "YYYY-MM-DD" },
          time: { type: "string", description: "HH:MM" },
        },
        required: ["title", "date"],
      },
    },
  },
  build_mini_app: {
    type: "function",
    function: {
      name: "build_mini_app",
      description:
        "Uloží jednu malou samostatnou HTML aplikaci. Bez externích URL. Trvalá data jen přes window.kapsa.save(key, value) a window.kapsa.load(key), které doplní hostitel.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          description: { type: "string" },
          html: { type: "string", description: "Celý HTML dokument, ideálně pod 5000 znaků." },
        },
        required: ["name", "html"],
      },
    },
  },
};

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
      name: clip(persona.name, 40) || "Kapsa",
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
  };
}

function localTurn(input: TurnInput): AgentResult {
  if (input.toolRound) {
    const text = input.toolRound.results.map((result) => result.content).filter(Boolean).join(" ") || "Uloženo.";
    return { ok: true, kind: "message", text };
  }
  const last = [...input.history].reverse().find((item) => item.role === "user")?.content ?? "";
  const intent = interpret(last);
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
    return { ok: true, kind: "message", text: input.context || "Kapsa je prázdná." };
  }
  if (intent.kind === "app") {
    return { ok: true, kind: "message", text: `${intent.name} je v záložce Aplikace. Ze Siri ji otevře věta „Otevři ${intent.name.toLowerCase()}“.` };
  }
  if (/miniaplikac/i.test(last)) {
    return {
      ok: true,
      kind: "message",
      text: "Novou miniaplikaci složím, když je na serveru XAI_API_KEY. Ukázky Nákup, Návyky a Soustředění už v Aplikacích jsou.",
    };
  }
  return {
    ok: true,
    kind: "message",
    text: "Bez modelu na serveru umím věty do kapsy: připomeň, poznámka, událost, co mám dnes. Delší rozhovor běží, když nasazení dostane XAI_API_KEY.",
  };
}

function systemText(input: TurnInput): string {
  const roster =
    input.persona.kind === "team"
      ? input.persona.roster.map((bot) => `${bot.name} (${bot.role}): ${bot.brief}`).join("\n")
      : "";
  return [
    `Jsi ${input.persona.name}, role ${input.persona.role || "agent"}.`,
    input.persona.brief,
    roster ? `Tým:\n${roster}` : "",
    "Odpovídej česky a krátce. Nic neukládej slovy, jen nástrojem. Neodkazuj na kredity ani předplatné.",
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
  const tools = input.tools.map((name) => CATALOG[name]).filter(Boolean);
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
    return { ok: false, error: `Model neodpověděl (${response.status}). ${detail.slice(0, 180)}` };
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
  return { ok: true, kind: "message", text: text || "Hotovo." };
}

export const agentTurn = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const parsed = parseTurn(input);
    if (!parsed) throw new Error("Neplatný požadavek.");
    return parsed;
  })
  .handler(async ({ data }): Promise<AgentResult> => {
    if (!allowCall()) return { ok: false, error: "Příliš mnoho požadavků. Zkus to za chvíli." };
    const key = process.env.XAI_API_KEY?.trim();
    if (!key) return localTurn(data);
    try {
      return await remoteTurn(data, key);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Model se neozval.";
      return { ok: false, error: message };
    }
  });
