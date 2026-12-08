import { languageOf, localTurn, parseTurn } from "@/lib/agent-core";
import { providerTurn } from "@/lib/agent-providers";
import { dict } from "@/lib/i18n";
import { DEFAULT_XAI_MODEL } from "@/lib/models";
import { activeProviderHasKey, defaultProviders } from "@/lib/providers";
import { usePocket } from "@/lib/store";
import type { AgentResult, AiProviderId, TurnInput } from "@/lib/types";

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
  const state = usePocket.getState();
  const providers = state.providers ?? defaultProviders();
  const provider: AiProviderId = parsed.persona.provider || state.activeProvider || "xai";
  const config = providers[provider] ?? providers.xai;
  const apiKey = (config?.apiKey || (provider === "xai" ? state.xaiApiKey : "") || "").trim();
  const model = (parsed.persona.model || config?.model || state.xaiModel || DEFAULT_XAI_MODEL).trim();
  const canCall = Boolean(apiKey) || (provider === "custom" && activeProviderHasKey(providers, "custom"));

  if (canCall) {
    try {
      return await providerTurn(parsed, provider, apiKey, model, config?.baseUrl);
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
