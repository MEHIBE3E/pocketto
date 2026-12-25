import { useContext, useMemo, useState } from "react";
import { Check, FileText, Search, Trash2, X } from "lucide-react";
import { MorningBriefCard } from "@/components/morning-brief-card";
import { PocketSearchPanel } from "@/components/pocket-search-panel";
import * as Switch from "@radix-ui/react-switch";
import { OsContext } from "@/components/frame";
import { SiriPanel } from "@/components/siri-panel";
import { Button, Field, TextArea, TextInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fold } from "@/lib/commands";
import { formatAttachmentSize } from "@/lib/note-attachments";
import { nativeFileSrc } from "@/lib/pocketto-native";
import { shareText } from "@/lib/share";
import { openNativeAttachment } from "@/lib/share-intake";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import type { Caps, PocketAttachment, PocketSearchFilter, PocketTab, ReminderRepeat } from "@/lib/types";

export function PocketView() {
  const os = useContext(OsContext);
  const tab = usePocket((state) => state.pocketTab);
  const setTab = usePocket((state) => state.setPocketTab);
  const { m } = useI18n();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PocketSearchFilter>("all");
  const searching = query.trim().length > 0;
  const tabs: { id: PocketTab; label: string }[] = [
    { id: "reminders", label: m.pocket.reminders },
    { id: "notes", label: m.pocket.notes },
    { id: "calendar", label: m.pocket.calendar },
    { id: "siri", label: os === "ios" ? m.pocket.siri : m.pocket.auto },
    { id: "caps", label: m.pocket.caps },
  ];
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-line px-4 py-3">
        <h1 className="os-title font-medium">{m.pocket.title}</h1>
        <p className="text-sm text-faint">{os === "ios" ? m.pocket.iosLead : m.pocket.otherLead}</p>
      </header>
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full min-w-0 max-w-xl flex-col gap-4">
          <MorningBriefCard />
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" strokeWidth={1.75} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={m.search.placeholder}
              aria-label={m.pocket.search}
              className="h-11 w-full rounded-[14px] border border-line bg-surface py-0 pl-10 pr-11 text-sm text-ink outline-none placeholder:text-faint"
            />
            {query ? (
              <button
                type="button"
                className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-muted"
                aria-label={m.search.resetFilter}
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            ) : null}
          </label>
          {searching ? (
            <PocketSearchPanel
              query={query}
              filter={filter}
              onFilter={setFilter}
              onReset={() => {
                setQuery("");
                setFilter("all");
              }}
            />
          ) : null}
          {searching ? null : (
          <div className="flex flex-wrap gap-1 rounded-lg bg-surface p-1" role="tablist">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={cn("h-11 rounded-md px-3 text-sm", tab === item.id ? "bg-raised text-ink" : "text-muted")}
                onClick={() => {
                  setTab(item.id);
                  setQuery("");
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          )}
          {searching ? null : tab === "reminders" ? <Reminders query="" /> : null}
          {searching ? null : tab === "notes" ? <Notes query="" /> : null}
          {searching ? null : tab === "calendar" ? <Calendar query="" /> : null}
          {searching ? null : tab === "siri" ? <SiriPanel /> : null}
          {searching ? null : tab === "caps" ? <Capabilities /> : null}
        </div>
      </div>
    </section>
  );
}

function matches(query: string, ...parts: string[]) {
  const needle = fold(query.trim());
  if (!needle) return true;
  return parts.some((part) => fold(part).includes(needle));
}

function Reminders({ query }: { query: string }) {
  const reminders = usePocket((state) => state.reminders);
  const addReminder = usePocket((state) => state.addReminder);
  const toggleReminder = usePocket((state) => state.toggleReminder);
  const deleteReminder = usePocket((state) => state.deleteReminder);
  const setNotice = usePocket((state) => state.setNotice);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [repeat, setRepeat] = useState<ReminderRepeat>("none");
  const { m } = useI18n();
  const filtered = useMemo(
    () => reminders.filter((item) => matches(query, item.title, item.when, item.repeat ?? "")),
    [reminders, query],
  );

  const repeats: { id: ReminderRepeat; label: string }[] = [
    { id: "none", label: m.pocket.repeatNone },
    { id: "daily", label: m.pocket.repeatDaily },
    { id: "weekly", label: m.pocket.repeatWeekly },
    { id: "weekdays", label: m.pocket.repeatWeekdays },
  ];

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          addReminder(title, when, undefined, repeat);
          setTitle("");
          setWhen("");
          setRepeat("none");
        }}
      >
        <Field label={m.pocket.reminder}>
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder={m.pocket.reminderPlaceholder} />
        </Field>
        <Field label={m.pocket.when}>
          <TextInput value={when} onChange={(event) => setWhen(event.target.value)} placeholder={m.pocket.whenPlaceholder} />
        </Field>
        <Field label={m.pocket.repeat}>
          <select
            className="h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value as ReminderRepeat)}
            aria-label={m.pocket.repeat}
          >
            {repeats.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <Button type="submit" variant="primary" className="self-start" disabled={!title.trim()}>
          {m.pocket.add}
        </Button>
      </form>
      {reminders.length === 0 ? <p className="text-sm text-faint">{m.pocket.noReminder}</p> : null}
      {reminders.length > 0 && filtered.length === 0 ? <p className="text-sm text-faint">{m.pocket.noSearch}</p> : null}
      <ul className="flex flex-col">
        {filtered.map((item) => (
          <li key={item.id} className="flex items-center gap-3 border-t border-line py-1">
            <button type="button" className="flex min-h-11 flex-1 items-center gap-3 text-left" onClick={() => toggleReminder(item.id)}>
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-sm border border-line",
                  item.done && "border-accent bg-accent text-accent-ink",
                )}
              >
                {item.done ? <Check className="size-3" strokeWidth={2} /> : null}
              </span>
              <span>
                <span className={cn(item.done && "text-faint line-through")}>{item.title}</span>
                {item.when ? <span className="block text-sm text-faint">{item.when}</span> : null}
                {item.repeat && item.repeat !== "none" ? (
                  <span className="block text-sm text-faint">
                    {repeats.find((entry) => entry.id === item.repeat)?.label ?? item.repeat}
                  </span>
                ) : null}
              </span>
            </button>
            <Button
              variant="ghost"
              onClick={async () => {
                const result = await shareText(item.title, [item.title, item.when].filter(Boolean).join("\n"));
                setNotice(result === "shared" ? m.pocket.shared : result === "copied" ? m.pocket.copied : m.pocket.shareFailed);
              }}
            >
              {m.pocket.share}
            </Button>
            <Button variant="ghost" onClick={() => deleteReminder(item.id)}>
              {m.pocket.delete}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notes({ query }: { query: string }) {
  const notes = usePocket((state) => state.notes);
  const addNote = usePocket((state) => state.addNote);
  const deleteNote = usePocket((state) => state.deleteNote);
  const removeNoteAttachment = usePocket((state) => state.removeNoteAttachment);
  const setNotice = usePocket((state) => state.setNotice);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const { m } = useI18n();
  const filtered = useMemo(
    () =>
      notes.filter((note) =>
        matches(query, note.title, note.body, ...(note.attachments ?? []).map((item) => item.name)),
      ),
    [notes, query],
  );

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim() && !body.trim()) return;
          addNote(title, body);
          setTitle("");
          setBody("");
        }}
      >
        <Field label={m.pocket.noteTitle}>
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder={m.pocket.noteTitlePlaceholder} />
        </Field>
        <Field label={m.pocket.noteBody}>
          <TextArea value={body} onChange={(event) => setBody(event.target.value)} placeholder={m.pocket.noteBodyPlaceholder} />
        </Field>
        <Button type="submit" variant="primary" className="self-start" disabled={!title.trim() && !body.trim()}>
          {m.pocket.save}
        </Button>
      </form>
      {notes.length === 0 ? <p className="text-sm text-faint">{m.pocket.noNote}</p> : null}
      {notes.length > 0 && filtered.length === 0 ? <p className="text-sm text-faint">{m.pocket.noSearch}</p> : null}
      <ul className="flex flex-col gap-3">
        {filtered.map((note) => (
          <li key={note.id} className="rounded-lg border border-line p-3">
            <p className="font-medium">{note.title}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{note.body}</p>
            {note.attachments?.length ? (
              <ul className="mt-3 flex flex-col gap-2">
                {note.attachments.map((attachment) => (
                  <NoteAttachment
                    key={attachment.id}
                    attachment={attachment}
                    openLabel={m.pocket.openAttachment}
                    deleteLabel={m.pocket.deleteAttachment}
                    onDelete={() => removeNoteAttachment(note.id, attachment.id)}
                  />
                ))}
              </ul>
            ) : null}
            <div className="mt-2 flex gap-2">
              <Button
                variant="ghost"
                className="px-0"
                onClick={async () => {
                  const result = await shareText(note.title, `${note.title}\n\n${note.body}`.trim());
                  setNotice(result === "shared" ? m.pocket.shared : result === "copied" ? m.pocket.copied : m.pocket.shareFailed);
                }}
              >
                {m.pocket.share}
              </Button>
              <Button variant="ghost" className="px-0" onClick={() => deleteNote(note.id)}>
                {m.pocket.delete}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NoteAttachment({
  attachment,
  openLabel,
  deleteLabel,
  onDelete,
}: {
  attachment: PocketAttachment;
  openLabel: string;
  deleteLabel: string;
  onDelete: () => void;
}) {
  const preview = attachment.kind === "image" ? attachment.dataUrl || nativeFileSrc(attachment.uri) : "";
  if (attachment.kind === "image" && preview) {
    return (
      <li className="overflow-hidden rounded-[14px] border border-line">
        <img src={preview} alt={attachment.name} className="max-h-48 w-full object-cover" />
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-sm text-ink">{attachment.name}</span>
          <span className="text-xs text-faint">{formatAttachmentSize(attachment.size)}</span>
          <button type="button" className="grid size-11 place-items-center text-muted" aria-label={deleteLabel} onClick={onDelete}>
            <Trash2 className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 rounded-[14px] border border-line bg-surface p-2.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-raised text-muted">
        <FileText className="size-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ink">{attachment.name}</span>
        <span className="block text-xs text-faint">
          {attachment.mime} · {formatAttachmentSize(attachment.size)}
        </span>
      </span>
      <Button variant="ghost" onClick={() => void openNativeAttachment(attachment)}>
        {openLabel}
      </Button>
      <Button variant="ghost" onClick={onDelete}>
        {deleteLabel}
      </Button>
    </li>
  );
}

function Calendar({ query }: { query: string }) {
  const events = usePocket((state) => state.events);
  const addEvent = usePocket((state) => state.addEvent);
  const deleteEvent = usePocket((state) => state.deleteEvent);
  const setNotice = usePocket((state) => state.setNotice);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const { m } = useI18n();
  const filtered = useMemo(
    () => events.filter((item) => matches(query, item.title, item.date, item.time)),
    [events, query],
  );

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          addEvent(title, date, time);
          setTitle("");
        }}
      >
        <Field label={m.pocket.event}>
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder={m.pocket.eventPlaceholder} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={m.pocket.day}>
            <TextInput type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label={m.pocket.time}>
            <TextInput type="time" value={time} onChange={(event) => setTime(event.target.value)} />
          </Field>
        </div>
        <Button type="submit" variant="primary" className="self-start" disabled={!title.trim()}>
          {m.pocket.add}
        </Button>
      </form>
      {events.length === 0 ? <p className="text-sm text-faint">{m.pocket.noEvent}</p> : null}
      {events.length > 0 && filtered.length === 0 ? <p className="text-sm text-faint">{m.pocket.noSearch}</p> : null}
      <ul className="flex flex-col">
        {filtered.map((item) => (
          <li key={item.id} className="flex items-center gap-3 border-t border-line py-2">
            <span className="min-w-0 flex-1">
              <span className="block">{item.title}</span>
              <span className="block text-sm text-faint">
                {item.date} {item.time}
              </span>
            </span>
            <Button
              variant="ghost"
              onClick={async () => {
                const result = await shareText(item.title, [item.title, `${item.date} ${item.time}`.trim()].filter(Boolean).join("\n"));
                setNotice(result === "shared" ? m.pocket.shared : result === "copied" ? m.pocket.copied : m.pocket.shareFailed);
              }}
            >
              {m.pocket.share}
            </Button>
            <Button variant="ghost" onClick={() => deleteEvent(item.id)}>
              {m.pocket.delete}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Capabilities() {
  const caps = usePocket((state) => state.caps);
  const setCap = usePocket((state) => state.setCap);
  const resetLocal = usePocket((state) => state.resetLocal);
  const { m } = useI18n();
  const fields: { key: keyof Caps; label: string; hint: string }[] = [
    { key: "reminders", label: m.pocket.capReminders, hint: m.pocket.capRemindersHint },
    { key: "notes", label: m.pocket.capNotes, hint: m.pocket.capNotesHint },
    { key: "calendar", label: m.pocket.capCalendar, hint: m.pocket.capCalendarHint },
    { key: "miniapps", label: m.pocket.capApps, hint: m.pocket.capAppsHint },
  ];
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{m.pocket.capsLead}</p>
      {fields.map((field) => (
        <label key={field.key} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
          <span>
            <span className="block text-sm">{field.label}</span>
            <span className="block text-sm text-faint">{field.hint}</span>
          </span>
          <Switch.Root
            checked={caps[field.key]}
            onCheckedChange={(value) => setCap(field.key, value)}
            className="relative h-6 w-11 shrink-0 rounded-full bg-raised data-[state=checked]:bg-accent"
            aria-label={field.label}
          >
            <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-ink" />
          </Switch.Root>
        </label>
      ))}
      <Button variant="danger" className="self-start" onClick={() => resetLocal()}>
        {m.pocket.reset}
      </Button>
    </div>
  );
}
