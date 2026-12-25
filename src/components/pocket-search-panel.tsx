import { Bell, Calendar, FileText, Paperclip, Search } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { searchCounts, searchPocket } from "@/lib/pocket-search";
import { searchResultsPrompt } from "@/lib/brief-ai";
import { hasAnyProviderKey } from "@/lib/providers";
import { runTurn } from "@/lib/run-turn";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import type { PocketSearchFilter, PocketSearchHit } from "@/lib/types";

export function PocketSearchPanel({
  query,
  filter,
  onFilter,
  onReset,
}: {
  query: string;
  filter: PocketSearchFilter;
  onFilter: (filter: PocketSearchFilter) => void;
  onReset: () => void;
}) {
  const { locale, m } = useI18n();
  const reminders = usePocket((state) => state.reminders);
  const notes = usePocket((state) => state.notes);
  const events = usePocket((state) => state.events);
  const providers = usePocket((state) => state.providers);
  const setView = usePocket((state) => state.setView);
  const setTab = usePocket((state) => state.setPocketTab);
  const source = { reminders, notes, events };
  const hits = searchPocket(source, query, filter);
  const counts = searchCounts(source, query);
  const keyed = hasAnyProviderKey(providers);
  const chips: { id: PocketSearchFilter; label: string; count: number }[] = [
    { id: "all", label: m.search.filterAll, count: counts.all },
    { id: "reminder", label: m.search.filterReminders, count: counts.reminder },
    { id: "note", label: m.search.filterNotes, count: counts.note },
    { id: "event", label: m.search.filterCalendar, count: counts.event },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className={cn(
              "h-11 rounded-full border px-3 text-xs font-bold",
              filter === chip.id ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-muted",
            )}
            onClick={() => onFilter(chip.id)}
          >
            {chip.label} ({chip.count})
          </button>
        ))}
      </div>
      {hits.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-raised text-muted">
            <Search className="size-6" strokeWidth={1.75} />
          </span>
          <p className="font-bold text-ink">
            {m.search.emptyTitle} “{query}”
          </p>
          <p className="text-sm text-muted">{m.search.emptyHint}</p>
          <Button variant="primary" onClick={onReset}>
            {m.search.resetFilter}
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {hits.map((hit) => (
            <li key={`${hit.kind}-${hit.id}`}>
              <button
                type="button"
                className="flex min-h-11 w-full items-start gap-3 rounded-[14px] border border-line bg-surface px-3 py-2 text-left"
                onClick={() => {
                  setTab(hit.kind === "reminder" ? "reminders" : hit.kind === "note" ? "notes" : "calendar");
                }}
              >
                <HitBadge hit={hit} labels={m} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{hit.title}</span>
                  {hit.attachmentName ? (
                    <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                      <Paperclip className="size-3" strokeWidth={1.75} />
                      {hit.attachmentName}
                    </span>
                  ) : hit.snippet ? (
                    <span className="block truncate text-xs text-muted">{hit.snippet}</span>
                  ) : null}
                </span>
                <span className="text-xs font-semibold text-faint">{hit.meta === "attachment" ? "" : hit.meta}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {keyed && hits.length ? (
        <Button
          variant="quiet"
          onClick={() => {
            setView("chat");
            void runTurn(searchResultsPrompt(hits, query, locale), null, null);
          }}
        >
          {m.search.askAi} ({hits.length})
        </Button>
      ) : null}
    </div>
  );
}

function HitBadge({
  hit,
  labels,
}: {
  hit: PocketSearchHit;
  labels: { search: { badgeReminder: string; badgeNote: string; badgeAttachment: string; badgeCalendar: string } };
}) {
  const attachment = Boolean(hit.attachmentName);
  const Icon = hit.kind === "reminder" ? Bell : hit.kind === "event" ? Calendar : attachment ? Paperclip : FileText;
  const text =
    hit.kind === "reminder"
      ? labels.search.badgeReminder
      : hit.kind === "event"
        ? labels.search.badgeCalendar
        : attachment
          ? labels.search.badgeAttachment
          : labels.search.badgeNote;
  return (
    <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-raised px-2 py-0.5 text-[11px] font-extrabold text-ink">
      <Icon className="size-3" strokeWidth={1.75} />
      {text}
    </span>
  );
}
