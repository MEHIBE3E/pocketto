import { createServerFn } from "@tanstack/react-start";
import { dict } from "@/lib/i18n";
import { languageOf, localTurn, parseTurn, remoteTurn } from "@/lib/agent-core";
import type { AgentResult } from "@/lib/types";

const hits: number[] = [];

function allowCall(): boolean {
  const now = Date.now();
  while (hits.length && now - hits[0]! > 60_000) hits.shift();
  if (hits.length >= 24) return false;
  hits.push(now);
  return true;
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
      return await remoteTurn(data, key, process.env.XAI_MODEL || "grok-4");
    } catch (error) {
      const message = error instanceof Error ? error.message : copy.modelSilent;
      return { ok: false, error: message };
    }
  });
