import { useEffect, useState } from "react";
import { Inbox, LayoutGrid, MessageSquare, Users } from "lucide-react";
import { AppsView } from "@/components/apps-view";
import { BotsView } from "@/components/bots-view";
import { ChatView } from "@/components/chat-view";
import { DeviceFrame, type Os } from "@/components/frame";
import { PocketView } from "@/components/pocket-view";
import { cn } from "@/lib/cn";
import { consumeLaunch, watchReminders } from "@/lib/launch";
import { usePocket } from "@/lib/store";
import type { ViewId } from "@/lib/types";

const NAV: { id: ViewId; label: string; icon: typeof MessageSquare }[] = [
  { id: "chat", label: "Rozhovor", icon: MessageSquare },
  { id: "bots", label: "Boti", icon: Users },
  { id: "apps", label: "Aplikace", icon: LayoutGrid },
  { id: "pocket", label: "Kapsa", icon: Inbox },
];

export function Shell() {
  const osChoice = usePocket((state) => state.osChoice);
  const [listOpen, setListOpen] = useState(false);

  useEffect(() => {
    let stop = () => {};
    let alive = true;
    void (async () => {
      await usePocket.persist.rehydrate();
      if (!alive) return;
      const choice = usePocket.getState().osChoice;
      if (!choice && /iPad|iPhone|iPod/.test(navigator.userAgent)) usePocket.getState().setOs("ios");
      await consumeLaunch();
      if (!alive) return;
      stop = watchReminders();
    })();
    return () => {
      alive = false;
      stop();
    };
  }, []);

  const primary: Os = osChoice === "android" ? "android" : "ios";

  return (
    <div className="min-h-dvh bg-[#07080a] text-ink">
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl items-stretch justify-center gap-6 md:px-6 md:py-6">
        <Phone os="ios" primary={primary} listOpen={listOpen} setListOpen={setListOpen} />
        <Phone os="android" primary={primary} listOpen={listOpen} setListOpen={setListOpen} />
      </div>
    </div>
  );
}

function Phone({
  os,
  primary,
  listOpen,
  setListOpen,
}: {
  os: Os;
  primary: Os;
  listOpen: boolean;
  setListOpen: (open: boolean) => void;
}) {
  const view = usePocket((state) => state.view);
  const setView = usePocket((state) => state.setView);
  const setOs = usePocket((state) => state.setOs);
  const visible = os === primary;

  return (
    <DeviceFrame
      os={os}
      className={cn(
        "md:max-w-[390px] md:rounded-[28px] md:border md:border-line md:shadow-2xl",
        visible ? "flex w-full" : "hidden xl:flex xl:w-[390px]",
      )}
    >
      <div className="flex h-8 shrink-0 items-center justify-between px-4 text-xs text-faint">
        <Clock />
        <span className="flex items-center gap-2">
          <button type="button" className="h-8 text-xs text-muted xl:hidden" onClick={() => setOs(os === "ios" ? "android" : "ios")}>
            {os === "android" ? "Android" : "iOS"}
          </button>
          <span className="hidden xl:inline">{os === "android" ? "Android" : "iOS"}</span>
        </span>
      </div>
      <Notice />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {view === "chat" ? <ChatView listOpen={listOpen} setListOpen={setListOpen} /> : null}
        {view === "bots" ? <BotsView /> : null}
        {view === "apps" ? <AppsView /> : null}
        {view === "pocket" ? <PocketView /> : null}
      </div>
      <nav className="nav-safe grid shrink-0 grid-cols-4 border-t border-line bg-surface" aria-label="Hlavní">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => {
                setView(item.id);
                setListOpen(false);
              }}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 text-xs",
                active ? "text-ink" : "text-faint",
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} />
              {item.label}
            </button>
          );
        })}
      </nav>
    </DeviceFrame>
  );
}

function Notice() {
  const notice = usePocket((state) => state.notice);
  const returnTo = usePocket((state) => state.returnTo);
  const setNotice = usePocket((state) => state.setNotice);
  if (!notice) return null;
  return (
    <div className="mx-3 mb-2 flex min-w-0 items-start gap-2 rounded-md bg-raised px-3 py-2">
      <p className="min-w-0 flex-1 text-sm">
        {notice}
        {returnTo ? (
          <>
            {" "}
            <a className="underline" href={returnTo}>
              Zpět do Zkratek
            </a>
          </>
        ) : null}
      </p>
      <button type="button" className="h-11 shrink-0 text-sm text-muted" onClick={() => setNotice(null)}>
        Zavřít
      </button>
    </div>
  );
}

function Clock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" }));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);
  return <span className="tabular-nums">{time}</span>;
}
