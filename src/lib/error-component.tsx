import { dict, isLocale } from "@/lib/i18n";

function savedLocale(): string {
  if (typeof localStorage === "undefined") return "en";
  try {
    const raw = localStorage.getItem("pocketto") || localStorage.getItem("kapsa") || "{}";
    const parsed = JSON.parse(raw) as { state?: { locale?: unknown } };
    return isLocale(parsed.state?.locale) ? parsed.state.locale : "en";
  } catch {
    return "en";
  }
}

export function AppErrorComponent({ error }: { error: unknown }) {
  const copy = dict(savedLocale()).errors;
  const message = error instanceof Error ? error.message : copy.unknown;
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-6 text-ink">
      <div className="max-w-md">
        <h1 className="font-display text-3xl">{copy.title}</h1>
        <p className="mt-3 text-sm text-muted">{message}</p>
      </div>
    </main>
  );
}
