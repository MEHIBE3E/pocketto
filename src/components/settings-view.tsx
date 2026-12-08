import { ArrowLeft } from "lucide-react";
import { LOCALES, LOCALE_META } from "@/lib/i18n";
import { useI18n } from "@/lib/use-i18n";
import { cn } from "@/lib/cn";

export function SettingsView({ onClose }: { onClose: () => void }) {
  const { locale, setLocale, m } = useI18n();
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-2">
        <button type="button" className="grid h-11 w-11 place-items-center" aria-label={m.settings.back} onClick={onClose}>
          <ArrowLeft className="size-5" strokeWidth={1.75} />
        </button>
        <h1 className="min-w-0 flex-1 truncate font-medium">{m.settings.title}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
          <h2 className="text-sm text-muted">{m.settings.language}</h2>
          <p className="text-sm text-faint">{m.settings.hint}</p>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.language}>
            {LOCALES.map((id) => {
              const selected = locale === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setLocale(id)}
                  className={cn(
                    "flex h-11 items-center justify-between rounded-md border px-3 text-left text-sm",
                    selected ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-ink",
                  )}
                >
                  <span>{LOCALE_META[id].nativeName}</span>
                  <span className="text-xs uppercase tracking-wide">{id}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
