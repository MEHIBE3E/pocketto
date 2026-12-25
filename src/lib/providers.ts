import type { AiProviderId, ProvidersState } from "@/lib/types";

export const PROVIDER_IDS: AiProviderId[] = ["xai", "openai", "gemini", "anthropic", "custom"];

export const DEFAULT_MODELS: Record<AiProviderId, string> = {
  xai: "grok-4.7",
  openai: "gpt-4.1-mini",
  gemini: "gemini-3.5-flash-lite",
  anthropic: "claude-sonnet-4-5",
  custom: "llama3.2",
};

export const BUILTIN_PROVIDER_MODELS: Record<AiProviderId, string[]> = {
  xai: ["grok-4.7", "grok-4.6", "grok-4.3", "grok-4", "grok-3-mini", "latest"],
  openai: ["gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-4o-mini", "o4-mini"],
  gemini: ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"],
  anthropic: ["claude-sonnet-4-5", "claude-opus-4-5", "claude-haiku-4-5", "claude-3-5-haiku-latest"],
  custom: ["llama3.2", "qwen2.5", "mistral", "phi4"],
};

export function migrateGeminiModel(model: string): string {
  const value = model.trim();
  if (!value) return DEFAULT_MODELS.gemini;
  const lower = value.toLowerCase();
  if (lower === "gemini-2.0-flash" || lower.startsWith("gemini-1.5-")) {
    return DEFAULT_MODELS.gemini;
  }
  return value;
}

export function defaultProviders(): ProvidersState {
  return {
    xai: { id: "xai", apiKey: "", model: DEFAULT_MODELS.xai },
    openai: { id: "openai", apiKey: "", model: DEFAULT_MODELS.openai },
    gemini: { id: "gemini", apiKey: "", model: DEFAULT_MODELS.gemini },
    anthropic: { id: "anthropic", apiKey: "", model: DEFAULT_MODELS.anthropic },
    custom: { id: "custom", apiKey: "", model: DEFAULT_MODELS.custom, baseUrl: "http://127.0.0.1:11434/v1" },
  };
}

export function providerEndpoint(provider: AiProviderId, baseUrl?: string): string {
  switch (provider) {
    case "xai":
      return "https://api.x.ai/v1";
    case "openai":
      return "https://api.openai.com/v1";
    case "gemini":
      return "https://generativelanguage.googleapis.com/v1beta/openai";
    case "anthropic":
      return "https://api.anthropic.com/v1";
    case "custom":
      return (baseUrl || "http://127.0.0.1:11434/v1").replace(/\/$/, "");
  }
}

export function providerLabelKey(provider: AiProviderId): string {
  return provider;
}

export async function fetchProviderModels(
  provider: AiProviderId,
  apiKey: string,
  baseUrl?: string,
  signal?: AbortSignal,
): Promise<string[]> {
  if (provider === "anthropic") {
    // Anthropic has no public models list endpoint comparable to OpenAI; use builtins.
    return BUILTIN_PROVIDER_MODELS.anthropic;
  }
  if (!apiKey.trim() && provider !== "custom") {
    return BUILTIN_PROVIDER_MODELS[provider];
  }
  const root = providerEndpoint(provider, baseUrl);
  const headers: Record<string, string> = {};
  if (apiKey.trim()) headers.authorization = `Bearer ${apiKey.trim()}`;
  const response = await fetch(`${root}/models`, { headers, signal });
  if (!response.ok) throw new Error(`models ${response.status}`);
  const payload = (await response.json()) as { data?: Array<{ id?: string }> };
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows
    .map((row) => (row.id ?? "").trim())
    .filter(Boolean)
    .filter((id) => {
      const lower = id.toLowerCase();
      return !(lower.includes("embed") || lower.includes("tts") || lower.includes("whisper") || lower.includes("dall-e") || lower.includes("image") || lower.includes("video"));
    })
    .sort((a, b) => a.localeCompare(b));
}

export function mergeProviderModels(provider: AiProviderId, apiIds: string[], selected: string) {
  const seen = new Set<string>();
  const list: { id: string; source: "api" | "builtin" | "custom" }[] = [];
  const push = (id: string, source: "api" | "builtin" | "custom") => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    list.push({ id, source });
  };
  for (const id of apiIds) push(id, "api");
  for (const id of BUILTIN_PROVIDER_MODELS[provider]) push(id, "builtin");
  if (selected.trim() && !seen.has(selected.trim())) push(selected.trim(), "custom");
  return list;
}

export function hasAnyProviderKey(providers: ProvidersState): boolean {
  return PROVIDER_IDS.some((id) => Boolean(providers[id]?.apiKey?.trim()));
}

export function activeProviderHasKey(providers: ProvidersState, id: AiProviderId): boolean {
  return Boolean(providers[id]?.apiKey?.trim()) || (id === "custom" && Boolean(providers.custom.baseUrl?.trim()));
}
