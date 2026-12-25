import type { AiProviderId } from "@/lib/types";

export type ModelOption = {
  id: string;
  label?: string;
  descriptionKey?: "flagship" | "balanced" | "fast" | "latest" | "custom";
  source: "builtin" | "api" | "custom";
};

/** Sensible chat models when the live catalog cannot be fetched. */
export const BUILTIN_MODELS: ModelOption[] = [
  { id: "grok-4.7", descriptionKey: "flagship", source: "builtin" },
  { id: "grok-4.6", descriptionKey: "balanced", source: "builtin" },
  { id: "grok-4.3", descriptionKey: "balanced", source: "builtin" },
  { id: "grok-4", descriptionKey: "balanced", source: "builtin" },
  { id: "grok-3-mini", descriptionKey: "fast", source: "builtin" },
  { id: "latest", descriptionKey: "latest", source: "builtin" },
];

export const DEFAULT_XAI_MODEL = "grok-4.7";

type ApiModel = {
  id?: string;
  aliases?: string[];
  completion_text_token_price?: number;
  prompt_text_token_price?: number;
  image_price?: number;
  output_modalities?: string[];
};

function isChatModel(model: ApiModel): boolean {
  const id = (model.id ?? "").toLowerCase();
  if (!id) return false;
  if (id.includes("imagine") || id.includes("image") || id.includes("video") || id.includes("tts") || id.includes("voice")) {
    return false;
  }
  if (Array.isArray(model.output_modalities) && model.output_modalities.length > 0 && !model.output_modalities.includes("text")) {
    return false;
  }
  if (typeof model.image_price === "number" && model.image_price > 0 && !model.completion_text_token_price && !model.prompt_text_token_price) {
    return false;
  }
  return true;
}

function describeBuiltin(id: string): ModelOption["descriptionKey"] {
  return BUILTIN_MODELS.find((item) => item.id === id)?.descriptionKey;
}

export function mergeModelLists(apiIds: string[], selected: string): ModelOption[] {
  const seen = new Set<string>();
  const list: ModelOption[] = [];
  const push = (option: ModelOption) => {
    if (!option.id || seen.has(option.id)) return;
    seen.add(option.id);
    list.push(option);
  };

  for (const id of apiIds) {
    push({ id, descriptionKey: describeBuiltin(id), source: "api" });
  }
  for (const item of BUILTIN_MODELS) push(item);
  if (selected.trim() && !seen.has(selected.trim())) {
    push({ id: selected.trim(), descriptionKey: "custom", source: "custom" });
  }
  return list;
}

export async function fetchChatModels(
  provider: AiProviderId,
  apiKey: string,
  baseUrl?: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const { BUILTIN_PROVIDER_MODELS, fetchProviderModels } = await import("@/lib/providers");
  if (!apiKey.trim() && provider !== "custom") {
    return provider === "xai" ? BUILTIN_MODELS.map((item) => item.id) : BUILTIN_PROVIDER_MODELS[provider];
  }
  if (provider === "xai" && apiKey.trim()) {
    try {
      return await fetchXaiModels(apiKey, signal);
    } catch {
      /* fall through to the generic catalog */
    }
  }
  return fetchProviderModels(provider, apiKey, baseUrl, signal);
}

export async function fetchXaiModels(apiKey: string, signal?: AbortSignal): Promise<string[]> {
  const response = await fetch("https://api.x.ai/v1/models", {
    headers: { authorization: `Bearer ${apiKey}` },
    signal,
  });
  if (!response.ok) throw new Error(`models ${response.status}`);
  const payload = (await response.json()) as { data?: ApiModel[] };
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows
    .filter(isChatModel)
    .map((row) => row.id!.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}
