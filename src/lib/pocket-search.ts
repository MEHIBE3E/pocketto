import type {
  CalEvent,
  Note,
  PocketSearchFilter,
  PocketSearchHit,
  Reminder,
} from "@/lib/types";

export type PocketSearchSource = {
  reminders: Reminder[];
  notes: Note[];
  events: CalEvent[];
};

export function foldSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function scoreMatch(needle: string, ...parts: string[]): number {
  if (!needle) return 1;
  let best = 0;
  for (const part of parts) {
    const hay = foldSearch(part);
    if (!hay) continue;
    if (hay === needle) best = Math.max(best, 3);
    else if (hay.startsWith(needle)) best = Math.max(best, 2);
    else if (hay.includes(needle)) best = Math.max(best, 1);
  }
  return best;
}

export function searchPocket(
  source: PocketSearchSource,
  query: string,
  filter: PocketSearchFilter = "all",
): PocketSearchHit[] {
  const needle = foldSearch(query.trim());
  const hits: PocketSearchHit[] = [];

  if (filter === "all" || filter === "reminder") {
    for (const item of source.reminders) {
      const score = scoreMatch(needle, item.title, item.when, item.repeat ?? "");
      if (!score) continue;
      hits.push({
        kind: "reminder",
        id: item.id,
        title: item.title,
        snippet: item.when,
        meta: item.when,
        score,
      });
    }
  }

  if (filter === "all" || filter === "note") {
    for (const item of source.notes) {
      const attachmentNames = (item.attachments ?? []).map((attachment) => attachment.name);
      const score = scoreMatch(needle, item.title, item.body, ...attachmentNames);
      if (!score) continue;
      const matchedAttachment = attachmentNames.find((name) => foldSearch(name).includes(needle) && needle);
      hits.push({
        kind: "note",
        id: item.id,
        title: item.title,
        snippet: matchedAttachment || item.body.slice(0, 80),
        meta: matchedAttachment ? "attachment" : "",
        score,
        attachmentName: matchedAttachment,
      });
    }
  }

  if (filter === "all" || filter === "event") {
    for (const item of source.events) {
      const score = scoreMatch(needle, item.title, item.date, item.time);
      if (!score) continue;
      hits.push({
        kind: "event",
        id: item.id,
        title: item.title,
        snippet: `${item.date} ${item.time}`.trim(),
        meta: `${item.date} ${item.time}`.trim(),
        score,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

export function searchCounts(source: PocketSearchSource, query: string) {
  return {
    all: searchPocket(source, query, "all").length,
    reminder: searchPocket(source, query, "reminder").length,
    note: searchPocket(source, query, "note").length,
    event: searchPocket(source, query, "event").length,
  };
}
