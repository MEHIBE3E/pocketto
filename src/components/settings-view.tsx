import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { buildBackup, downloadBackup, parseBackup } from "@/lib/backup";
import { presentBot } from "@/lib/bots";
import { LOCALES, LOCALE_META } from "@/lib/i18n";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import { cn } from "@/lib/cn";
import type { ThemeMode } from "@/lib/types";
import { ModelPicker } from "@/components/model-picker";
import { Button, Field, TextInput } from "@/components/ui";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function SettingsView({ onClose }: { onClose: () => void }) {
  const { locale, setLocale, m } = useI18n();
  const theme = usePocket((state) => state.theme);
  const setTheme = usePocket((state) => state.setTheme);
  const defaultBotId = usePocket((state) => state.defaultBotId);
  const setDefaultBotId = usePocket((state) => state.setDefaultBotId);
  const bots = usePocket((state) => state.bots);
  const auto = usePocket((state) => state.auto);
  const setAuto = usePocket((state) => state.setAuto);
  const exportBackup = usePocket((state) => state.exportBackup);
  const importBackup = usePocket((state) => state.importBackup);
  const resetLocal = usePocket((state) => state.resetLocal);
  const setNotice = usePocket((state) => state.setNotice);
  const xaiApiKey = usePocket((state) => state.xaiApiKey);
  const setXaiApiKey = usePocket((state) => state.setXaiApiKey);
  const fileRef = useRef<HTMLInputElement>(null);
  const [perm, setPerm] = useState<NotificationPermission | "off">("off");
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [keyDraft, setKeyDraft] = useState(xaiApiKey);

  useEffect(() => {
    setPerm(typeof Notification === "undefined" ? "off" : Notification.permission);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const themes: { id: ThemeMode; label: string }[] = [
    { id: "system", label: m.settings.themeSystem },
    { id: "light", label: m.settings.themeLight },
    { id: "dark", label: m.settings.themeDark },
  ];

  const botOptions = [
    { id: null as string | null, label: m.settings.defaultPocketto },
    { id: "team", label: m.settings.defaultTeam },
    ...bots.map((bot) => ({ id: bot.id, label: presentBot(bot, locale).name })),
  ];

  async function enableNotifications() {
    if (typeof Notification === "undefined") {
      setPerm("off");
      return;
    }
    const result = await Notification.requestPermission();
    setPerm(result);
    if (result === "granted") setAuto("notify", true);
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-2">
        <button type="button" className="grid h-11 w-11 place-items-center" aria-label={m.settings.back} onClick={onClose}>
          <ArrowLeft className="size-5" strokeWidth={1.75} />
        </button>
        <h1 className="min-w-0 flex-1 truncate font-medium">{m.settings.title}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-8">
          <section className="flex flex-col gap-3">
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
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm text-muted">{m.settings.appearance}</h2>
            <p className="text-sm text-faint">{m.settings.theme}</p>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.theme}>
              {themes.map((item) => {
                const selected = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(item.id)}
                    className={cn(
                      "flex h-11 items-center justify-between rounded-md border px-3 text-left text-sm",
                      selected ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-ink",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm text-muted">{m.settings.defaultChat}</h2>
            <p className="text-sm text-faint">{m.settings.defaultChatHint}</p>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.defaultChat}>
              {botOptions.map((item) => {
                const selected = defaultBotId === item.id;
                return (
                  <button
                    key={item.id ?? "pocketto"}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setDefaultBotId(item.id)}
                    className={cn(
                      "flex h-11 items-center justify-between rounded-md border px-3 text-left text-sm",
                      selected ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-ink",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm text-muted">{m.settings.notifications}</h2>
            <p className="text-sm text-faint">{m.settings.notificationsHint}</p>
            <div className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2">
              <span className="text-sm">{auto.notify ? m.settings.notificationsOn : m.settings.notificationsOff}</span>
              <Button
                variant={auto.notify ? "ghost" : "primary"}
                onClick={() => {
                  if (auto.notify) {
                    setAuto("notify", false);
                    return;
                  }
                  void enableNotifications();
                }}
              >
                {auto.notify ? m.settings.notificationsOff : m.settings.notificationsEnable}
              </Button>
            </div>
            {perm === "off" ? <p className="text-sm text-faint">{m.settings.notificationsUnavailable}</p> : null}
            {perm === "denied" ? <p className="text-sm text-faint">{m.settings.notificationsBlocked}</p> : null}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm text-muted">{m.settings.install}</h2>
            <p className="text-sm text-faint">{m.settings.installHint}</p>
            {installed ? (
              <p className="text-sm">{m.settings.installReady}</p>
            ) : installEvent ? (
              <Button
                variant="primary"
                className="self-start"
                onClick={async () => {
                  await installEvent.prompt();
                  setInstallEvent(null);
                }}
              >
                {m.settings.installAction}
              </Button>
            ) : (
              <p className="text-sm text-faint">{m.settings.installManual}</p>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm text-muted">{m.settings.data}</h2>
            <p className="text-sm text-faint">{m.settings.dataHint}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  downloadBackup(buildBackup(exportBackup()));
                }}
              >
                {m.settings.export}
              </Button>
              <Button variant="ghost" onClick={() => fileRef.current?.click()}>
                {m.settings.import}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (!window.confirm(m.settings.clearConfirm)) return;
                  resetLocal();
                  setNotice(m.settings.cleared);
                }}
              >
                {m.settings.clear}
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                try {
                  const text = await file.text();
                  importBackup(parseBackup(text));
                  setNotice(m.settings.imported);
                } catch {
                  setNotice(m.settings.importFailed);
                }
              }}
            />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm text-muted">{m.settings.deploy}</h2>
            <p className="text-sm text-faint">{m.settings.deployHint}</p>
            <Field label={m.settings.modelKey}>
              <TextInput
                type="password"
                autoComplete="off"
                value={keyDraft}
                onChange={(event) => setKeyDraft(event.target.value)}
                placeholder={m.settings.modelKeyPlaceholder}
              />
            </Field>
            <p className="text-sm text-faint">{m.settings.modelKeyHint}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  setXaiApiKey(keyDraft);
                  setKeyDraft(keyDraft.trim());
                  setNotice(m.settings.modelKeySaved);
                }}
              >
                {m.settings.modelKeySave}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setXaiApiKey("");
                  setKeyDraft("");
                  setNotice(m.settings.modelKeyCleared);
                }}
              >
                {m.settings.modelKeyClear}
              </Button>
            </div>
            <ModelPicker />
          </section>
        </div>
      </div>
    </section>
  );
}
