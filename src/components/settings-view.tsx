import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { buildBackup, downloadBackup, inspectBackup, serializeBackup } from "@/lib/backup";
import { presentBot } from "@/lib/bots";
import { LOCALES, LOCALE_META } from "@/lib/i18n";
import { listTtsVoices, ttsSupported } from "@/lib/voice";
import { ensureNotificationPermission, requestExactAlarmPermissionIfNeeded } from "@/lib/notifications";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import { cn } from "@/lib/cn";
import type { AccentId, AiProviderId, ThemeMode } from "@/lib/types";
import { PROVIDER_IDS } from "@/lib/providers";
import { shareFile } from "@/lib/share";
import { ProviderPicker, providerTitle } from "@/components/provider-picker";
import { Button, Field, TextInput } from "@/components/ui";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const ACCENTS: AccentId[] = ["coral", "ocean", "forest", "violet", "slate"];

export function SettingsView({ onClose }: { onClose: () => void }) {
  const { locale, setLocale, m } = useI18n();
  const theme = usePocket((state) => state.theme);
  const setTheme = usePocket((state) => state.setTheme);
  const accent = usePocket((state) => state.accent);
  const setAccent = usePocket((state) => state.setAccent);
  const defaultBotId = usePocket((state) => state.defaultBotId);
  const setDefaultBotId = usePocket((state) => state.setDefaultBotId);
  const bots = usePocket((state) => state.bots);
  const auto = usePocket((state) => state.auto);
  const setAuto = usePocket((state) => state.setAuto);
  const exportBackup = usePocket((state) => state.exportBackup);
  const importBackup = usePocket((state) => state.importBackup);
  const resetLocal = usePocket((state) => state.resetLocal);
  const setNotice = usePocket((state) => state.setNotice);
  const providers = usePocket((state) => state.providers);
  const activeProvider = usePocket((state) => state.activeProvider);
  const setActiveProvider = usePocket((state) => state.setActiveProvider);
  const setProviderKey = usePocket((state) => state.setProviderKey);
  const setProviderBaseUrl = usePocket((state) => state.setProviderBaseUrl);
  const voice = usePocket((state) => state.voice);
  const setVoicePrefs = usePocket((state) => state.setVoicePrefs);
  const backupIncludeKeys = usePocket((state) => state.backupIncludeKeys);
  const setBackupIncludeKeys = usePocket((state) => state.setBackupIncludeKeys);
  const fileRef = useRef<HTMLInputElement>(null);
  const [perm, setPerm] = useState<NotificationPermission | "off">("off");
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [keyDrafts, setKeyDrafts] = useState<Record<AiProviderId, string>>(() => ({
    xai: providers.xai.apiKey,
    openai: providers.openai.apiKey,
    gemini: providers.gemini.apiKey,
    anthropic: providers.anthropic.apiKey,
    custom: providers.custom.apiKey,
  }));
  const [baseUrlDraft, setBaseUrlDraft] = useState(providers.custom.baseUrl ?? "");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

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

  useEffect(() => {
    if (!ttsSupported()) return;
    const load = () => setVoices(listTtsVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const themes: { id: ThemeMode; label: string }[] = [
    { id: "system", label: m.settings.themeSystem },
    { id: "light", label: m.settings.themeLight },
    { id: "dark", label: m.settings.themeDark },
  ];

  const accentLabels: Record<AccentId, string> = {
    coral: m.settings.accentCoral,
    ocean: m.settings.accentOcean,
    forest: m.settings.accentForest,
    violet: m.settings.accentViolet,
    slate: m.settings.accentSlate,
  };

  const botOptions = [
    { id: null as string | null, label: m.settings.defaultPocketto },
    { id: "team", label: m.settings.defaultTeam },
    ...bots.map((bot) => ({ id: bot.id, label: presentBot(bot, locale).name })),
  ];

  async function enableNotifications() {
    const result = await ensureNotificationPermission();
    setPerm(result === "granted" ? "granted" : result === "denied" ? "denied" : "default");
    if (result === "granted") {
      setAuto("notify", true);
      void requestExactAlarmPermissionIfNeeded();
    }
  }

  async function exportNow(share = false) {
    const backup = buildBackup(exportBackup());
    if (share) {
      const result = await shareFile(
        "pocketto-backup.json",
        serializeBackup(backup),
        "application/json",
        "Pocketto",
      );
      setNotice(result === "failed" ? m.pocket.shareFailed : result === "copied" ? m.pocket.copied : m.pocket.shared);
      return;
    }
    downloadBackup(backup);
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
            <p className="text-sm text-faint">{m.settings.accent}</p>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.accent}>
              {ACCENTS.map((id) => {
                const selected = accent === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setAccent(id)}
                    className={cn(
                      "flex h-11 items-center justify-between rounded-md border px-3 text-left text-sm",
                      selected ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-ink",
                    )}
                  >
                    {accentLabels[id]}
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
            <h2 className="text-sm text-muted">{m.settings.voiceTitle}</h2>
            <Field label={m.settings.voiceVoice}>
              <select
                className="h-11 w-full rounded-md border border-line bg-canvas px-3 text-sm text-ink"
                value={voice.ttsVoiceURI}
                onChange={(event) => setVoicePrefs({ ttsVoiceURI: event.target.value })}
                disabled={!ttsSupported()}
              >
                <option value="">{m.settings.themeSystem}</option>
                {voices.map((item) => (
                  <option key={item.voiceURI} value={item.voiceURI}>
                    {item.name} ({item.lang})
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`${m.settings.voiceRate}: ${voice.speechRate.toFixed(1)}`}>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={voice.speechRate}
                onChange={(event) => setVoicePrefs({ speechRate: Number(event.target.value) })}
                className="w-full accent-[var(--color-accent)]"
              />
            </Field>
            <div className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2">
              <span className="text-sm">{m.settings.voiceWake}</span>
              <Button variant={voice.wakeEnabled ? "ghost" : "primary"} onClick={() => setVoicePrefs({ wakeEnabled: !voice.wakeEnabled })}>
                {voice.wakeEnabled ? m.voice.wakeOn : m.voice.wakeOff}
              </Button>
            </div>
            <p className="text-sm text-faint">{m.voice.wakeHint}</p>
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
            <label className="flex items-start gap-3 rounded-md border border-line px-3 py-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={backupIncludeKeys}
                onChange={(event) => setBackupIncludeKeys(event.target.checked)}
              />
              <span>
                <span className="block">{m.settings.backupIncludeKeys}</span>
                <span className="block text-faint">{m.settings.backupIncludeKeysHint}</span>
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void exportNow(false)}>
                {m.settings.export}
              </Button>
              <Button variant="ghost" onClick={() => void exportNow(true)}>
                {m.pocket.share}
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
                  const inspected = inspectBackup(text);
                  if (inspected.status === "needs-password") {
                    setNotice(m.settings.importFailed);
                    return;
                  }
                  importBackup(inspected.data);
                  setNotice(m.settings.imported);
                } catch {
                  setNotice(m.settings.importFailed);
                }
              }}
            />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm text-muted">{m.settings.providersTitle}</h2>
            <p className="text-sm text-faint">{m.settings.providersHint}</p>
            <p className="text-sm text-faint">{m.settings.geminiTierHint}</p>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={m.settings.providersTitle}>
              {PROVIDER_IDS.map((id) => {
                const selected = activeProvider === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setActiveProvider(id)}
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
            {PROVIDER_IDS.map((id) => (
              <Field key={id} label={`${providerTitle(id, m.settings)} — ${m.settings.apiKeyLabel}`}>
                <div className="flex flex-col gap-2">
                  <TextInput
                    type="password"
                    autoComplete="off"
                    value={keyDrafts[id]}
                    onChange={(event) => setKeyDrafts((current) => ({ ...current, [id]: event.target.value }))}
                    placeholder={id === "xai" ? m.settings.modelKeyPlaceholder : m.settings.apiKeyLabel}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      onClick={() => {
                        setProviderKey(id, keyDrafts[id]);
                        setNotice(m.settings.modelKeySaved);
                      }}
                    >
                      {m.settings.modelKeySave}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setProviderKey(id, "");
                        setKeyDrafts((current) => ({ ...current, [id]: "" }));
                        setNotice(m.settings.modelKeyCleared);
                      }}
                    >
                      {m.settings.modelKeyClear}
                    </Button>
                  </div>
                </div>
              </Field>
            ))}
            <Field label={m.settings.baseUrl}>
              <TextInput
                value={baseUrlDraft}
                onChange={(event) => setBaseUrlDraft(event.target.value)}
                placeholder="http://127.0.0.1:11434/v1"
              />
            </Field>
            <p className="text-sm text-faint">{m.settings.baseUrlHint}</p>
            <Button
              variant="quiet"
              className="self-start"
              onClick={() => {
                setProviderBaseUrl("custom", baseUrlDraft);
                setNotice(m.settings.modelKeySaved);
              }}
            >
              {m.settings.modelKeySave}
            </Button>
            <ProviderPicker showProvider={false} />
          </section>
        </div>
      </div>
    </section>
  );
}
