import { useEffect, useRef, useState } from "react";
import { Button, Field, TextInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fetchXaiModels, mergeModelLists, type ModelOption } from "@/lib/models";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";

function describe(option: ModelOption, desc: Record<string, string>): string | null {
  if (!option.descriptionKey) return null;
  return desc[option.descriptionKey] ?? null;
}

function apiIdsFrom(options: ModelOption[]): string[] {
  return options.filter((item) => item.source === "api").map((item) => item.id);
}

export function ModelPicker({ compact = false }: { compact?: boolean }) {
  const { m } = useI18n();
  const xaiApiKey = usePocket((state) => state.xaiApiKey);
  const xaiModel = usePocket((state) => state.xaiModel);
  const setXaiModel = usePocket((state) => state.setXaiModel);
  const [options, setOptions] = useState<ModelOption[]>(() => mergeModelLists([], xaiModel));
  const [fromApi, setFromApi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [custom, setCustom] = useState("");
  const [notice, setLocalNotice] = useState<string | null>(null);
  const apiIdsRef = useRef<string[]>([]);

  async function loadCatalog(key: string) {
    if (!key.trim()) {
      apiIdsRef.current = [];
      setOptions(mergeModelLists([], xaiModel));
      setFromApi(false);
      setLocalNotice(null);
      return;
    }
    setLoading(true);
    try {
      const ids = await fetchXaiModels(key.trim());
      apiIdsRef.current = ids;
      setOptions(mergeModelLists(ids, xaiModel));
      setFromApi(true);
      setLocalNotice(null);
    } catch {
      apiIdsRef.current = [];
      setOptions(mergeModelLists([], xaiModel));
      setFromApi(false);
      setLocalNotice(m.settings.modelFetchFailed);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!xaiApiKey.trim()) {
        if (!cancelled) {
          apiIdsRef.current = [];
          setOptions(mergeModelLists([], xaiModel));
          setFromApi(false);
          setLocalNotice(null);
        }
        return;
      }
      setLoading(true);
      try {
        const ids = await fetchXaiModels(xaiApiKey.trim());
        if (!cancelled) {
          apiIdsRef.current = ids;
          setOptions(mergeModelLists(ids, xaiModel));
          setFromApi(true);
          setLocalNotice(null);
        }
      } catch {
        if (!cancelled) {
          apiIdsRef.current = [];
          setOptions(mergeModelLists([], xaiModel));
          setFromApi(false);
          setLocalNotice(m.settings.modelFetchFailed);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Reload catalog only when the saved API key changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xaiApiKey]);

  useEffect(() => {
    setOptions(mergeModelLists(apiIdsRef.current, xaiModel));
  }, [xaiModel]);

  if (compact) {
    return (
      <label className="flex min-w-0 items-center gap-2">
        <span className="sr-only">{m.chat.modelSwitch}</span>
        <select
          className="h-8 max-w-[9.5rem] truncate rounded-md border border-line bg-surface px-2 text-xs text-ink"
          value={options.some((item) => item.id === xaiModel) ? xaiModel : ""}
          aria-label={m.chat.modelSwitch}
          onChange={(event) => {
            const value = event.target.value;
            if (value) setXaiModel(value);
          }}
        >
          {!options.some((item) => item.id === xaiModel) ? <option value="">{xaiModel}</option> : null}
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.id}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Field label={m.settings.modelPick}>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.modelPick}>
          {options.map((option) => {
            const selected = xaiModel === option.id;
            const hint = describe(option, m.settings.modelDesc);
            return (
              <button
                key={`${option.source}-${option.id}`}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setXaiModel(option.id)}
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
        <Button variant="ghost" disabled={!xaiApiKey.trim() || loading} onClick={() => void loadCatalog(xaiApiKey)}>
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
              setXaiModel(value);
              setCustom("");
              setOptions(mergeModelLists(apiIdsFrom(options), value));
            }}
          >
            {m.settings.modelCustomUse}
          </Button>
        </div>
      </Field>
    </div>
  );
}
