import { runAgentTurn } from "@/lib/agent-client";
import { morningBriefPrompt, type MorningBriefSource, buildMorningBrief } from "@/lib/morning-brief";
import { usePocket } from "@/lib/store";
import type { MorningBrief, PocketSearchHit } from "@/lib/types";

export async function summarizeMorningBrief(
  brief: MorningBrief,
  signal: AbortSignal,
): Promise<string> {
  const state = usePocket.getState();
  const result = await runAgentTurn(
    {
      persona: {
        kind: "kapsa",
        name: "Pocketto",
        role: "assistant",
        brief: "",
        roster: [],
      },
      history: [{ role: "user", content: morningBriefPrompt(brief, state.locale) }],
      context: "",
      tools: [],
      toolRound: null,
      locale: state.locale,
    },
    { signal },
  );
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  if (!result.ok) throw new Error(result.error);
  if (result.kind === "message") return result.text.trim();
  return result.text.trim();
}

export function searchResultsPrompt(hits: PocketSearchHit[], query: string, locale: string): string {
  const header =
    locale === "cs"
      ? `Odpověz nad výsledky hledání v kapse pro „${query}“.`
      : `Answer using these Pocket search results for “${query}”.`;
  const lines = hits.map((hit) => `- [${hit.kind}] ${hit.title}${hit.snippet ? ` — ${hit.snippet}` : ""}`);
  return [header, ...lines].join("\n");
}

export function currentBrief(source: MorningBriefSource): MorningBrief {
  return buildMorningBrief(source);
}
