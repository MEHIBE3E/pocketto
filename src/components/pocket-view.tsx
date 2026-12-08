import { useContext, useState } from "react";
import { Check } from "lucide-react";
import * as Switch from "@radix-ui/react-switch";
import { OsContext } from "@/components/frame";
import { SiriPanel } from "@/components/siri-panel";
import { Button, Field, TextArea, TextInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import type { Caps, PocketTab } from "@/lib/types";

export function PocketView() {
  const os = useContext(OsContext);
  const tab = usePocket((state) => state.pocketTab);
  const setTab = usePocket((state) => state.setPocketTab);
  const { m } = useI18n();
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
          <div className="flex flex-wrap gap-1 rounded-lg bg-surface p-1" role="tablist">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={cn("h-11 rounded-md px-3 text-sm", tab === item.id ? "bg-raised text-ink" : "text-muted")}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {tab === "reminders" ? <Reminders /> : null}
          {tab === "notes" ? <Notes /> : null}
          {tab === "calendar" ? <Calendar /> : null}
          {tab === "siri" ? <SiriPanel /> : null}
          {tab === "caps" ? <Capabilities /> : null}
        </div>
      </div>
    </section>
  );
}

function Reminders() {
  const reminders = usePocket((state) => state.reminders);
  const addReminder = usePocket((state) => state.addReminder);
  const toggleReminder = usePocket((state) => state.toggleReminder);
  const deleteReminder = usePocket((state) => state.deleteReminder);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const { m } = useI18n();

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          addReminder(title, when);
          setTitle("");
          setWhen("");
        }}
      >
        <Field label={m.pocket.reminder}>
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder={m.pocket.reminderPlaceholder} />
        </Field>
        <Field label={m.pocket.when}>
          <TextInput value={when} onChange={(event) => setWhen(event.target.value)} placeholder={m.pocket.whenPlaceholder} />
        </Field>
        <Button type="submit" variant="primary" className="self-start" disabled={!title.trim()}>
          {m.pocket.add}
        </Button>
      </form>
      {reminders.length === 0 ? <p className="text-sm text-faint">{m.pocket.noReminder}</p> : null}
      <ul className="flex flex-col">
        {reminders.map((item) => (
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
              </span>
            </button>
            <Button variant="ghost" onClick={() => deleteReminder(item.id)}>
              {m.pocket.delete}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notes() {
  const notes = usePocket((state) => state.notes);
  const addNote = usePocket((state) => state.addNote);
  const deleteNote = usePocket((state) => state.deleteNote);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const { m } = useI18n();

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
      <ul className="flex flex-col gap-3">
        {notes.map((note) => (
          <li key={note.id} className="rounded-lg border border-line p-3">
            <p className="font-medium">{note.title}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{note.body}</p>
            <Button variant="ghost" className="mt-2 px-0" onClick={() => deleteNote(note.id)}>
              {m.pocket.delete}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Calendar() {
  const events = usePocket((state) => state.events);
  const addEvent = usePocket((state) => state.addEvent);
  const deleteEvent = usePocket((state) => state.deleteEvent);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const { m } = useI18n();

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
      <ul className="flex flex-col">
        {events.map((item) => (
          <li key={item.id} className="flex items-center gap-3 border-t border-line py-2">
            <span className="min-w-0 flex-1">
              <span className="block">{item.title}</span>
              <span className="block text-sm text-faint">
                {item.date} {item.time}
              </span>
            </span>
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
