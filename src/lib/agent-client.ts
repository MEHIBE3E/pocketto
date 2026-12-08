import { languageOf, localTurn, parseTurn, remoteTurn } from "@/lib/agent-core";
import { dict } from "@/lib/i18n";
import { DEFAULT_XAI_MODEL } from "@/lib/models";
import { usePocket } from "@/lib/store";
import type { AgentResult, TurnInput } from "@/lib/types";

export function isCapacitorRuntime(): boolean {
  if (import.meta.env.VITE_POCKETTO_CAPACITOR) return true;
  if (typeof window === "undefined") return false;
  const host = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
  return Boolean(host.Capacitor?.isNativePlatform?.());
}

export async function runAgentTurn(
  input: TurnInput,
  options?: { signal?: AbortSignal },
): Promise<AgentResult> {
  const parsed = parseTurn(input) ?? input;
  const localKey = usePocket.getState().xaiApiKey?.trim();
  if (localKey) {
    const model = usePocket.getState().xaiModel?.trim() || DEFAULT_XAI_MODEL;
    try {
      return await remoteTurn(parsed, localKey, model);
    } catch (error) {
      const message = error instanceof Error ? error.message : dict(languageOf(parsed.locale)).agent.modelSilent;
      return { ok: false, error: message };
    }
  }

  // Keep this env check inline so Capacitor builds drop the server import.
  if (import.meta.env.VITE_POCKETTO_CAPACITOR) {
    return localTurn(parsed);
  }

  if (isCapacitorRuntime()) {
    return localTurn(parsed);
  }

  try {
    const { agentTurn } = await import("@/lib/agent");
    return await agentTurn({ data: parsed, signal: options?.signal });
  } catch {
    return localTurn(parsed);
  }
}
