import { Mascot } from "@/components/mascot";
import { Button } from "@/components/ui";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";

export function Onboarding() {
  const { locale, m } = useI18n();
  const setOnboardingDone = usePocket((state) => state.setOnboardingDone);
  // TODO i18n: dedicated onboarding.title/body/start keys (only onboardingSkip exists today)
  const title = locale === "cs" ? `Ahoj, já jsem ${m.brand}` : `Hi, I’m ${m.brand}`;
  const body =
    locale === "cs"
      ? "Osobní agent v kapse. Připomínky, poznámky a hlas — všechno zůstává u tebe."
      : "A personal agent in your pocket. Reminders, notes, and voice — all stays with you.";
  const cta = locale === "cs" ? "Začít" : "Get started";

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-scrim px-6 backdrop-blur-sm">
      <div className="bounce-in flex w-full max-w-sm flex-col items-center gap-5 rounded-xl border border-line bg-surface px-6 py-8 text-center shadow-2xl">
        <Mascot size={112} title={m.brand} />
        <div className="flex flex-col gap-2">
          <p className="os-title text-accent">{m.brand}</p>
          <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
          <p className="text-sm text-muted">{body}</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <Button variant="primary" className="w-full" onClick={() => setOnboardingDone(true)}>
            {cta}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => setOnboardingDone(true)}>
            {m.settings.onboardingSkip}
          </Button>
        </div>
      </div>
    </div>
  );
}
