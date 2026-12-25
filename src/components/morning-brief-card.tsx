import { useMemo, useRef, useState, type ReactNode } from "react";
import { Calendar, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { summarizeMorningBrief } from "@/lib/brief-ai";
import { buildMorningBrief } from "@/lib/morning-brief";
import { hasAnyProviderKey } from "@/lib/providers";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import { LOCALE_META } from "@/lib/i18n";

export function MorningBriefCard() {
  const { locale, m } = useI18n();
  const reminders = usePocket((state) => state.reminders);
  const events = usePocket((state) => state.events);
  const notes = usePocket((state) => state.notes);
  const providers = usePocket((state) => state.providers);
  const toggleReminder = usePocket((state) => state.toggleReminder);
  const setTab = usePocket((state) => state.setPocketTab);
  const keyed = hasAnyProviderKey(providers);
  const brief = useMemo(
    () => buildMorningBrief({ reminders, events, notes }),
    [reminders, events, notes],
  );
  const [open, setOpen] = useState(true);
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const dateLabel = new Date().toLocaleDateString(LOCALE_META[locale].intl, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  async function runSummary() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
    try {
      const text = await summarizeMorningBrief(brief, controller.signal);
      if (!controller.signal.aborted) setSummary(text);
    } catch (caught) {
      if (controller.signal.aborted || (caught instanceof DOMException && caught.name === "AbortError")) return;
      setError(true);
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }

  return (
    <section className="rounded-[20px] border border-line bg-surface p-4">
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left" onClick={() => setOpen((value) => !value)}>
        <span>
          <span className="block text-base font-bold text-ink">{m.brief.title}</span>
          <span className="block text-xs text-faint">{dateLabel}</span>
        </span>
        <span className="text-xs font-semibold text-muted">
          {brief.overdue.length} · {brief.todayReminders.length} · {brief.todayEvents.length}
        </span>
      </button>
      {open ? (
        <div className="mt-3 flex flex-col gap-3">
          {brief.empty ? (
            <div className="rounded-[14px] bg-raised px-3 py-4 text-center">
              <p className="font-bold text-ink">{m.brief.emptyTitle}</p>
              <p className="mt-1 text-sm text-muted">{m.brief.emptyBody}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button variant="quiet" onClick={() => setTab("reminders")}>
                  {m.brief.addReminder}
                </Button>
                <Button variant="quiet" onClick={() => setTab("notes")}>
                  {m.brief.addNote}
                </Button>
              </div>
            </div>
          ) : (
            <>
              {brief.overdue.length ? (
                <BriefGroup label={m.brief.overdue} danger>
                  {brief.overdue.map((item) => (
                    <BriefReminder key={item.id} title={item.title} when={item.when} done={item.done} danger onToggle={() => toggleReminder(item.id)} />
                  ))}
                </BriefGroup>
              ) : null}
              {brief.todayReminders.length ? (
                <BriefGroup label={m.brief.todayReminders}>
                  {brief.todayReminders.map((item) => (
                    <BriefReminder key={item.id} title={item.title} when={item.when} done={item.done} onToggle={() => toggleReminder(item.id)} />
                  ))}
                </BriefGroup>
              ) : null}
              {brief.todayEvents.length ? (
                <BriefGroup label={m.brief.todayEvents}>
                  {brief.todayEvents.map((item) => (
                    <div key={item.id} className="flex items-center gap-2 rounded-[12px] border border-line px-3 py-2">
                      <Calendar className="size-4 text-[#7ed0ff]" strokeWidth={1.75} />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{item.title}</span>
                      <span className="text-xs font-semibold text-faint">{item.time}</span>
                    </div>
                  ))}
                </BriefGroup>
              ) : null}
              {brief.recentNotes.length ? (
                <BriefGroup label={m.brief.recentNotes}>
                  {brief.recentNotes.map((item) => (
                    <button key={item.id} type="button" className="w-full rounded-[12px] border border-line px-3 py-2 text-left" onClick={() => setTab("notes")}>
                      <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
                      <span className="block truncate text-xs text-muted">{item.body}</span>
                      {item.attachments?.length ? <span className="text-xs text-faint">{item.attachments[0]?.name}</span> : null}
                    </button>
                  ))}
                </BriefGroup>
              ) : null}
            </>
          )}

          {keyed ? (
            <div className="border-t border-line pt-3">
              <Button variant="primary" className="w-full" onClick={() => void runSummary()} disabled={loading}>
                <Sparkles className="size-4" strokeWidth={1.75} />
                {m.brief.aiButton}
              </Button>
              <p className="mt-2 text-center text-xs text-faint">{m.brief.aiHint}</p>
              {loading ? (
                <div className="mt-3">
                  <div className="think mb-2 h-2.5 rounded-md bg-raised" />
                  <div className="think mb-2 h-2.5 rounded-md bg-raised" />
                  <div className="think mb-2 h-2.5 w-2/3 rounded-md bg-raised" />
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-muted">{m.brief.aiLoading}</p>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        abortRef.current?.abort();
                        setLoading(false);
                      }}
                    >
                      {m.brief.cancel}
                    </Button>
                  </div>
                </div>
              ) : null}
              {error ? (
                <div className="mt-3 rounded-[14px] border border-danger/50 bg-danger/10 p-3">
                  <p className="text-sm text-ink">{m.brief.aiError}</p>
                  <Button variant="quiet" className="mt-2" onClick={() => void runSummary()}>
                    {m.brief.retry}
                  </Button>
                </div>
              ) : null}
              {summary && !loading ? (
                <div className="mt-3 rounded-[14px] border-l-[3px] border-sun bg-raised p-3 text-sm text-ink">
                  <p className="whitespace-pre-wrap">{summary}</p>
                  <div className="mt-2 flex gap-2">
                    <Button variant="ghost" onClick={() => setSummary(null)}>
                      {m.brief.hide}
                    </Button>
                    <Button variant="ghost" onClick={() => void runSummary()}>
                      {m.brief.refresh}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function BriefGroup({ label, danger, children }: { label: string; danger?: boolean; children: ReactNode }) {
  return (
    <div>
      <p className={cn("mb-1 text-[11px] font-extrabold uppercase tracking-wide", danger ? "text-danger" : "text-muted")}>{label}</p>
      <div className="flex flex-col gap-1.5">{children}</div>
    </div>
  );
}

function BriefReminder({
  title,
  when,
  done,
  danger,
  onToggle,
}: {
  title: string;
  when: string;
  done: boolean;
  danger?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={cn("flex min-h-11 items-center gap-2 rounded-[12px] border px-3 py-2 text-left", danger ? "border-danger/45 bg-danger/10" : "border-line")}
      onClick={onToggle}
    >
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-sm border", done ? "border-accent bg-accent text-accent-ink" : danger ? "border-danger" : "border-line")}>
        {done ? <Check className="size-3" strokeWidth={2} /> : null}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm text-ink">{title}</span>
      <span className={cn("text-xs font-semibold", danger ? "text-danger" : "text-faint")}>{when}</span>
    </button>
  );
}
