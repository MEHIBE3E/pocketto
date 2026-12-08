import { useEffect, useRef, useState } from "react";
import { Button, Field, TextInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fetchChatModels, mergeModelLists, type ModelOption } from "@/lib/models";
import { mergeProviderModels, PROVIDER_IDS } from "@/lib/providers";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import type { AiProviderId } from "@/lib/types";

function describe(option: ModelOption, desc: Record<string, string>): string | null {
  if (!option.descriptionKey) return null;
  return desc[option.descriptionKey] ?? null;
}

function apiIdsFrom(options: ModelOption[]): string[] {
  return options.filter((item) => item.source === "api").map((item) => item.id);
}

function optionsFor(provider: AiProviderId, apiIds: string[], selected: string): ModelOption[] {
  if (provider === "xai") return mergeModelLists(apiIds, selected);
  return mergeProviderModels(provider, apiIds, selected).map((item) => ({
    id: item.id,
    source: item.source,
    descriptionKey: item.source === "custom" ? ("custom" as const) : undefined,
  }));
}

export function providerTitle(id: AiProviderId, labels: {
  providerXai: string;
  providerOpenAI: string;
  providerGemini: string;
  providerAnthropic: string;
  providerCustom: string;
}): string {
  switch (id) {
    case "xai":
      return labels.providerXai;
    case "openai":
      return labels.providerOpenAI;
    case "gemini":
      return labels.providerGemini;
    case "anthropic":
      return labels.providerAnthropic;
    case "custom":
      return labels.providerCustom;
  }
}

type PickerProps = {
  compact?: boolean;
  providerId?: AiProviderId;
  model?: string;
  onProvider?: (id: AiProviderId) => void;
  onModel?: (id: string) => void;
  showProvider?: boolean;
};

export function ProviderPicker({
  compact = false,
  providerId,
  model,
  onProvider,
  onModel,
  showProvider = true,
}: PickerProps) {
  const { m } = useI18n();
  const storeProvider = usePocket((state) => state.activeProvider);
  const providers = usePocket((state) => state.providers);
  const setActiveProvider = usePocket((state) => state.setActiveProvider);
  const setProviderModel = usePocket((state) => state.setProviderModel);
  const provider = providerId ?? storeProvider;
  const selectedModel = model ?? providers[provider]?.model ?? "";
  const apiKey = providers[provider]?.apiKey ?? "";
  const baseUrl = providers[provider]?.baseUrl;
  const [options, setOptions] = useState<ModelOption[]>(() => optionsFor(provider, [], selectedModel));
  const [fromApi, setFromApi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [custom, setCustom] = useState("");
  const [notice, setLocalNotice] = useState<string | null>(null);
  const apiIdsRef = useRef<string[]>([]);

  function applyProvider(id: AiProviderId) {
    if (onProvider) onProvider(id);
    else setActiveProvider(id);
  }

  function applyModel(id: string) {
    if (onModel) onModel(id);
    else setProviderModel(provider, id);
  }

  async function loadCatalog(id: AiProviderId, key: string, url?: string) {
    setLoading(true);
    try {
      const ids = await fetchChatModels(id, key, url);
      apiIdsRef.current = ids;
      setOptions(optionsFor(id, ids, selectedModel));
      setFromApi(ids.length > 0);
      setLocalNotice(null);
    } catch {
      apiIdsRef.current = [];
      setOptions(optionsFor(id, [], selectedModel));
      setFromApi(false);
      setLocalNotice(m.settings.modelFetchFailed);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const ids = await fetchChatModels(provider, apiKey, baseUrl);
        if (cancelled) return;
        apiIdsRef.current = ids;
        setOptions(optionsFor(provider, ids, selectedModel));
        setFromApi(ids.length > 0);
        setLocalNotice(null);
      } catch {
        if (cancelled) return;
        apiIdsRef.current = [];
        setOptions(optionsFor(provider, [], selectedModel));
        setFromApi(false);
        setLocalNotice(m.settings.modelFetchFailed);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Reload catalog when the provider or its key/url changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, apiKey, baseUrl]);

  useEffect(() => {
    setOptions(optionsFor(provider, apiIdsRef.current, selectedModel));
  }, [selectedModel, provider]);

  const providerSelect = showProvider ? (
    <select
      className={cn(
        "rounded-md border border-line bg-surface text-ink",
        compact ? "h-8 max-w-[7.5rem] truncate px-2 text-xs" : "h-11 w-full px-3 text-sm",
      )}
      value={provider}
      aria-label={m.chat.provider}
      onChange={(event) => applyProvider(event.target.value as AiProviderId)}
    >
      {PROVIDER_IDS.map((id) => (
        <option key={id} value={id}>
          {providerTitle(id, m.settings)}
        </option>
      ))}
    </select>
  ) : null;

  const modelSelect = (
    <select
      className={cn(
        "rounded-md border border-line bg-surface text-ink",
        compact ? "h-8 max-w-[9.5rem] truncate px-2 text-xs" : "h-11 w-full px-3 text-sm",
      )}
      value={options.some((item) => item.id === selectedModel) ? selectedModel : ""}
      aria-label={m.chat.modelSwitch}
      onChange={(event) => {
        const value = event.target.value;
        if (value) applyModel(value);
      }}
    >
      {!options.some((item) => item.id === selectedModel) ? <option value="">{selectedModel || m.bots.defaultModel}</option> : null}
      {options.map((option) => (
        <option key={`${option.source}-${option.id}`} value={option.id}>
          {option.id}
        </option>
      ))}
    </select>
  );

  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-1">
        {providerSelect}
        {modelSelect}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {showProvider ? (
        <Field label={m.settings.providersTitle}>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.providersTitle}>
            {PROVIDER_IDS.map((id) => {
              const selected = provider === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => applyProvider(id)}
                  className={cn(
                    "flex h-11 items-center justify-between rounded-md border px-3 text-left text-sm",
                    selected ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-ink",
                  )}
                >
                  {providerTitle(id, m.settings)}
                </button>
              );
            })}
          </div>
        </Field>
      ) : null}
      <Field label={m.settings.modelPick}>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.modelPick}>
          {options.map((option) => {
            const selected = selectedModel === option.id;
            const hint = describe(option, m.settings.modelDesc);
            return (
              <button
                key={`${option.source}-${option.id}`}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => applyModel(option.id)}
                className={cn(
                  "flex flex-col items-start rounded-md border px-3 py-2 text-left text-sm",
                  selected ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-ink",
                )}
              >
                <span className="font-medium">{option.id}</span>
                {hint ? <span className={cn("text-xs", selected ? "text-accent-ink/80" : "text-faint")}>{hint}</span> : null}
              </button>
            );
          })}
        </div>
      </Field>
      <p className="text-sm text-faint">
        {fromApi ? m.settings.modelFromApi : m.settings.modelFromBuiltin}
        {loading ? "…" : null}
      </p>
      {notice ? <p className="text-sm text-faint">{notice}</p> : null}
      <p className="text-sm text-faint">{m.settings.modelPickHint}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" disabled={loading} onClick={() => void loadCatalog(provider, apiKey, baseUrl)}>
          {m.settings.modelRefresh}
        </Button>
      </div>
      <Field label={m.settings.modelCustom}>
        <div className="flex gap-2">
          <TextInput
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder={m.settings.modelCustomPlaceholder}
          />
          <Button
            variant="primary"
            disabled={!custom.trim()}
            onClick={() => {
              const value = custom.trim();
              applyModel(value);
              setCustom("");
              setOptions(optionsFor(provider, apiIdsFrom(options), value));
            }}
          >
            {m.settings.modelCustomUse}
          </Button>
        </div>
      </Field>
    </div>
  );
}
