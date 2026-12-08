import { languageOf } from "@/lib/agent-core";
import { dict, fill } from "@/lib/i18n";
import { providerEndpoint } from "@/lib/providers";
import type { AgentCall, AgentResult, AiProviderId, HistoryContentPart, HistoryItem, TurnInput } from "@/lib/types";

const TOOL_NAMES = new Set([
  "create_reminder",
  "complete_reminder",
  "create_note",
  "create_event",
  "build_mini_app",
]);

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function catalog(locale: ReturnType<typeof languageOf>): Record<string, object> {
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

function asOpenAiContent(content: HistoryItem["content"]): string | HistoryContentPart[] {
  return content;
}

function historyToAnthropic(content: HistoryItem["content"]): Array<{ type: string; text?: string; source?: object }> {
  if (typeof content === "string") return [{ type: "text", text: content }];
  const parts: Array<{ type: string; text?: string; source?: object }> = [];
  for (const part of content) {
    if (part.type === "text") parts.push({ type: "text", text: part.text });
    else if (part.type === "image_url") {
      const url = part.image_url.url;
      const match = /^data:(.+);base64,(.+)$/.exec(url);
      if (match) {
        parts.push({
          type: "image",
          source: { type: "base64", media_type: match[1], data: match[2] },
        });
      } else {
        parts.push({ type: "text", text: "[image]" });
      }
    }
  }
  return parts;
}

function parseToolCalls(
  toolCalls: Array<{ id?: string; function?: { name?: string; arguments?: string } }> | undefined,
): AgentCall[] {
  return (toolCalls ?? [])
    .map((call, index) => ({
      id: clip(call.id, 80) || `call_${index}`,
      name: TOOL_NAMES.has(clip(call.function?.name, 40)) ? clip(call.function?.name, 40) : "",
      arguments: clip(call.function?.arguments, 8000) || "{}",
    }))
    .filter((call) => call.name)
    .slice(0, 4);
}

async function openAiCompatibleTurn(
  input: TurnInput,
  opts: { apiKey: string; model: string; baseUrl: string; extraHeaders?: Record<string, string> },
): Promise<AgentResult> {
  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: systemText(input) },
    ...input.history.map((item) => ({ role: item.role, content: asOpenAiContent(item.content) })),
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
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(opts.extraHeaders || {}),
  };
  if (opts.apiKey.trim()) headers.authorization = `Bearer ${opts.apiKey.trim()}`;
  const response = await fetch(`${opts.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: opts.model,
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
  const calls = parseToolCalls(message?.tool_calls);
  if (calls.length) return { ok: true, kind: "tools", text, calls };
  return { ok: true, kind: "message", text: text || dict(input.locale).agent.done };
}

async function anthropicTurn(input: TurnInput, apiKey: string, model: string): Promise<AgentResult> {
  const messages: Array<Record<string, unknown>> = [];
  for (const item of input.history) {
    messages.push({
      role: item.role === "assistant" ? "assistant" : "user",
      content: historyToAnthropic(item.content),
    });
  }
  if (input.toolRound) {
    messages.push({
      role: "assistant",
      content: [{ type: "text", text: input.toolRound.assistantText || "" }],
    });
    messages.push({
      role: "user",
      content: input.toolRound.results.map((result) => ({
        type: "tool_result",
        tool_use_id: result.id,
        content: result.content,
      })),
    });
  }
  const tools = input.tools.map((name) => {
    const entry = catalog(languageOf(input.locale))[name] as {
      function: { name: string; description: string; parameters: object };
    };
    return {
      name: entry.function.name,
      description: entry.function.description,
      input_schema: entry.function.parameters,
    };
  });
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      system: systemText(input),
      messages,
      tools: tools.length ? tools : undefined,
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
    content?: Array<{ type?: string; text?: string; id?: string; name?: string; input?: unknown }>;
  };
  const blocks = payload.content ?? [];
  const text = blocks
    .filter((block) => block.type === "text")
    .map((block) => block.text || "")
    .join("\n")
    .trim();
  const calls: AgentCall[] = blocks
    .filter((block) => block.type === "tool_use" && block.name && TOOL_NAMES.has(block.name))
    .map((block, index) => ({
      id: clip(block.id, 80) || `call_${index}`,
      name: clip(block.name, 40),
      arguments: JSON.stringify(block.input ?? {}),
    }))
    .slice(0, 4);
  if (calls.length) return { ok: true, kind: "tools", text, calls };
  return { ok: true, kind: "message", text: text || dict(input.locale).agent.done };
}

export async function providerTurn(
  input: TurnInput,
  provider: AiProviderId,
  apiKey: string,
  model: string,
  baseUrl?: string,
): Promise<AgentResult> {
  if (provider === "anthropic") return anthropicTurn(input, apiKey, model);
  const root = providerEndpoint(provider, baseUrl);
  return openAiCompatibleTurn(input, {
    apiKey,
    model,
    baseUrl: root,
  });
}
