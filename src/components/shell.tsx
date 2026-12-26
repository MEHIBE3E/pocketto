import { useEffect, useState } from "react";
import { Bell, Inbox, LayoutGrid, MessageSquare, Mic, Settings, Users } from "lucide-react";
import { AppsView } from "@/components/apps-view";
import { BotsView } from "@/components/bots-view";
import { ChatView } from "@/components/chat-view";
import { DeviceFrame, type Os } from "@/components/frame";
import { Onboarding } from "@/components/onboarding";
import { PocketView } from "@/components/pocket-view";
import { RemindersView } from "@/components/reminders-view";
import { SettingsView } from "@/components/settings-view";
import { OpenUrlDialog } from "@/components/open-url-dialog";
import { ShareIntake } from "@/components/share-intake";
import { VoiceView } from "@/components/voice-view";
import { cn } from "@/lib/cn";
import { LOCALE_META } from "@/lib/i18n";
import { isCapacitorRuntime } from "@/lib/agent-client";
import { consumeLaunch, watchReminders } from "@/lib/launch";
import { hydrateNativeReminders, hydrateSecureApiKeys, usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import type { ViewId } from "@/lib/types";

const NAV: { id: ViewId; icon: typeof MessageSquare }[] = [
  { id: "chat", icon: MessageSquare },
  { id: "voice", icon: Mic },
  { id: "reminders", icon: Bell },
  { id: "bots", icon: Users },
  { id: "apps", icon: LayoutGrid },
  { id: "pocket", icon: Inbox },
];

function navLabel(id: ViewId, m: ReturnType<typeof useI18n>["m"]): string {
  return m.nav[id];
}

export function Shell() {
  const osChoice = usePocket((state) => state.osChoice);
  const [listOpen, setListOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    let stop = () => {};
    let alive = true;
    void (async () => {
      await usePocket.persist.rehydrate();
      if (!alive) return;
      await hydrateSecureApiKeys();
      if (!alive) return;
      await hydrateNativeReminders();
      if (!alive) return;
      const choice = usePocket.getState().osChoice;
      if (!choice) {
        if (/iPad|iPhone|iPod/.test(navigator.userAgent)) usePocket.getState().setOs("ios");
        else if (isCapacitorRuntime() || /Android/i.test(navigator.userAgent)) usePocket.getState().setOs("android");
      }
      await consumeLaunch();
      if (!alive) return;
      stop = watchReminders();
      const capacitor = isCapacitorRuntime();
      if (!capacitor && "serviceWorker" in navigator) {
        try {
          await navigator.serviceWorker.register("/sw.js");
        } catch {
          /* offline shell is optional */
        }
      }
    })();
    return () => {
      alive = false;
      stop();
    };
  }, []);

  const native = isCapacitorRuntime();
  const primary: Os = osChoice === "android" || (native && osChoice !== "ios") ? "android" : "ios";

  if (native) {
    return (
      <div className="shell-bg min-h-dvh text-ink">
        <Phone
          os={primary}
          primary={primary}
          listOpen={listOpen}
          setListOpen={setListOpen}
          settingsOpen={settingsOpen}
          setSettingsOpen={setSettingsOpen}
          native
        />
      </div>
    );
  }

  return (
    <div className="shell-bg min-h-dvh text-ink">
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl items-stretch justify-center gap-6 md:px-6 md:py-6">
        <Phone os="ios" primary={primary} listOpen={listOpen} setListOpen={setListOpen} settingsOpen={settingsOpen} setSettingsOpen={setSettingsOpen} />
        <Phone os="android" primary={primary} listOpen={listOpen} setListOpen={setListOpen} settingsOpen={settingsOpen} setSettingsOpen={setSettingsOpen} />
      </div>
    </div>
  );
}

function Phone({
  os,
  primary,
  listOpen,
  setListOpen,
  settingsOpen,
  setSettingsOpen,
  native = false,
}: {
  os: Os;
  primary: Os;
  listOpen: boolean;
  setListOpen: (open: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  native?: boolean;
}) {
  const view = usePocket((state) => state.view);
  const setView = usePocket((state) => state.setView);
  const setOs = usePocket((state) => state.setOs);
  const onboardingDone = usePocket((state) => state.onboardingDone);
  const { m } = useI18n();
  const visible = os === primary;

  return (
    <DeviceFrame
      os={os}
      className={cn(
        native
          ? "flex h-dvh w-full"
          : "md:max-w-[390px] md:rounded-[28px] md:border md:border-line md:shadow-2xl",
        !native && (visible ? "flex w-full" : "hidden xl:flex xl:w-[390px]"),
      )}
    >
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-8 shrink-0 items-center justify-between px-4 text-xs text-faint">
          <Clock />
          <span className="flex items-center gap-2">
            {!native ? (
              <>
                <button type="button" className="h-8 text-xs text-muted xl:hidden" onClick={() => setOs(os === "ios" ? "android" : "ios")}>
                  {os === "android" ? "Android" : "iOS"}
                </button>
                <span className="hidden xl:inline">{os === "android" ? "Android" : "iOS"}</span>
              </>
            ) : null}
            <button
              type="button"
              className="grid h-8 w-8 place-items-center"
              aria-label={m.nav.settings}
              aria-pressed={settingsOpen}
              onClick={() => {
                setSettingsOpen(!settingsOpen);
                setListOpen(false);
              }}
            >
              <Settings className="size-4" strokeWidth={1.75} />
            </button>
          </span>
        </div>
        <Notice />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {settingsOpen ? (
            <SettingsView onClose={() => setSettingsOpen(false)} />
          ) : (
            <>
              {view === "chat" ? <ChatView listOpen={listOpen} setListOpen={setListOpen} /> : null}
              {view === "voice" ? <VoiceView /> : null}
              {view === "reminders" ? <RemindersView /> : null}
              {view === "bots" ? <BotsView /> : null}
              {view === "apps" ? <AppsView /> : null}
              {view === "pocket" ? <PocketView /> : null}
            </>
          )}
        </div>
        <nav className="nav-safe grid shrink-0 grid-cols-6 border-t border-line bg-surface" aria-label={m.nav.main}>
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = !settingsOpen && view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setView(item.id);
                  setListOpen(false);
                  setSettingsOpen(false);
                }}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] leading-tight",
                  active ? "text-ink" : "text-faint",
                )}
              >
                <Icon className="size-5" strokeWidth={1.75} />
                {navLabel(item.id, m)}
              </button>
            );
          })}
        </nav>
        <ShareIntake />
        <OpenUrlDialog />
        {!onboardingDone ? <Onboarding /> : null}
      </div>
    </DeviceFrame>
  );
}

function Notice() {
  const notice = usePocket((state) => state.notice);
  const returnTo = usePocket((state) => state.returnTo);
  const setNotice = usePocket((state) => state.setNotice);
  const { m } = useI18n();
  if (!notice) return null;
  return (
    <div className="mx-3 mb-2 flex min-w-0 items-start gap-2 rounded-md bg-raised px-3 py-2">
      <p className="min-w-0 flex-1 text-sm">
        {notice}
        {returnTo ? (
          <>
            {" "}
            <a className="underline" href={returnTo}>
              {m.notice.back}
            </a>
          </>
        ) : null}
      </p>
      <button type="button" className="h-11 shrink-0 text-sm text-muted" onClick={() => setNotice(null)}>
        {m.notice.close}
      </button>
    </div>
  );
}

function Clock() {
  const { locale } = useI18n();
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString(LOCALE_META[locale].intl, { hour: "2-digit", minute: "2-digit" }));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [locale]);
  return <span className="tabular-nums">{time}</span>;
}
