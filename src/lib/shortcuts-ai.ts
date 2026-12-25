import { runAgentTurn } from "@/lib/agent-client";
import { hasAnyProviderKey } from "@/lib/providers";
import { parseShortcutAiResponse } from "@/lib/shortcuts";
import { usePocket } from "@/lib/store";
import type { ShortcutDraft } from "@/lib/types";

const SYSTEM = `You convert one user sentence into a Pocketto shortcut draft.
Return ONLY JSON with keys: name, enabled, trigger, actions.
Allowed triggers: manual, schedule, share_text, morning_open.
Allowed actions: create_reminder, complete_reminder, create_note, create_event, daily_overview, open_app, ai_prompt, notify, open_url.
open_url must be http:// or https:// only.
Maximum 8 actions. No conditions, loops, or variables.
Refuse and return {"unsupported":true,"reason":"..."} for SMS, calls, Wi-Fi, Bluetooth, location, other apps, webhooks, or generated code.
Never invent unsupported actions.`;

export async function draftShortcutFromSentence(sentence: string, signal?: AbortSignal): Promise<ShortcutDraft> {
  const state = usePocket.getState();
  if (!hasAnyProviderKey(state.providers)) {
    return {
      ok: false,
      reason: state.locale === "cs" ? "Pro AI zkratky je potřeba uložený API klíč." : "AI shortcuts need a saved API key.",
    };
  }
  const result = await runAgentTurn(
    {
      persona: { kind: "kapsa", name: "Pocketto", role: "assistant", brief: SYSTEM, roster: [] },
      history: [{ role: "user", content: sentence.trim() }],
      context: SYSTEM,
      tools: [],
      toolRound: null,
      locale: state.locale,
    },
    { signal },
  );
  if (signal?.aborted) return { ok: false, reason: "cancelled" };
  if (!result.ok) return { ok: false, reason: result.error };
  const raw = result.text.trim();
  try {
    const parsed = JSON.parse(raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()) as { unsupported?: boolean; reason?: string };
    if (parsed && parsed.unsupported) {
      return { ok: false, reason: parsed.reason || "Unsupported request.", unsupportedRequest: sentence };
    }
  } catch {
    /* fall through to validator */
  }
  return parseShortcutAiResponse(raw);
}
