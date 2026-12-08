import { useMemo, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { Mascot } from "@/components/mascot";
import { Button, Field, TextInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ensureNotificationPermission } from "@/lib/notifications";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";

export function RemindersView() {
  const { m } = useI18n();
  const reminders = usePocket((state) => state.reminders);
  const updateReminder = usePocket((state) => state.updateReminder);
  const deleteReminder = usePocket((state) => state.deleteReminder);
  const toggleReminder = usePocket((state) => state.toggleReminder);
  const addReminder = usePocket((state) => state.addReminder);
  const setAuto = usePocket((state) => state.setAuto);
  const autoNotify = usePocket((state) => state.auto.notify);
  const setNotice = usePocket((state) => state.setNotice);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const sorted = useMemo(
    () =>
      [...reminders].sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.at || a.when).localeCompare(b.at || b.when);
      }),
    [reminders],
  );

  const requestNotify = async () => {
    const result = await ensureNotificationPermission();
    if (result === "granted") {
      setAuto("notify", true);
      setNotice(m.reminders.permissionGranted);
      return;
    }
    setNotice(m.reminders.permissionNeeded);
  };

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-line px-4 py-3">
        <h1 className="os-title font-medium">{m.reminders.title}</h1>
        <p className="text-sm text-faint">{m.reminders.openList}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant={autoNotify ? "quiet" : "primary"} onClick={() => void requestNotify()}>
              {m.settings.notificationsEnable}
            </Button>
            {autoNotify ? <span className="text-xs text-muted">{m.settings.notificationsOn}</span> : null}
          </div>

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
              <TextInput
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={m.pocket.reminderPlaceholder}
              />
            </Field>
            <Field label={m.reminders.whenLabel}>
              <TextInput
                value={when}
                onChange={(event) => setWhen(event.target.value)}
                placeholder={m.pocket.whenPlaceholder}
              />
            </Field>
            <Button type="submit" variant="primary" className="self-start" disabled={!title.trim()}>
              {m.pocket.add}
            </Button>
          </form>

          {sorted.length === 0 ? (
            <div className="bounce-in flex flex-col items-center gap-3 py-10 text-center">
              <Mascot size={88} title={m.brand} />
              <p className="text-sm text-faint">{m.reminders.empty}</p>
            </div>
          ) : (
            <ul className="flex flex-col">
              {sorted.map((item) => {
                const editing = editingId === item.id;
                return (
                  <li key={item.id} className="border-t border-line py-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        className={cn(
                          "mt-1 grid size-5 shrink-0 place-items-center rounded-sm border border-line",
                          item.done && "border-accent bg-accent text-accent-ink",
                        )}
                        aria-pressed={item.done}
                        aria-label={item.done ? "Undone" : "Done"}
                        onClick={() => toggleReminder(item.id)}
                      >
                        {item.done ? <Check className="size-3" strokeWidth={2} /> : null}
                      </button>
                      <div className="min-w-0 flex-1">
                        {editing ? (
                          <div className="flex flex-col gap-2">
                            <TextInput
                              value={item.title}
                              onChange={(event) =>
                                updateReminder(item.id, { title: event.target.value.slice(0, 140) })
                              }
                              aria-label={m.pocket.reminder}
                            />
                            <TextInput
                              value={item.when}
                              onChange={(event) =>
                                updateReminder(item.id, { when: event.target.value.slice(0, 80) })
                              }
                              aria-label={m.reminders.whenLabel}
                            />
                            <Button variant="quiet" className="self-start" onClick={() => setEditingId(null)}>
                              {m.reminders.save}
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="w-full min-w-0 text-left"
                            onClick={() => setEditingId(item.id)}
                            aria-label={m.reminders.edit}
                          >
                            <p className={cn("truncate text-sm font-medium", item.done && "text-faint line-through")}>
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-muted">{item.when || "—"}</p>
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        className="grid h-11 w-11 shrink-0 place-items-center text-muted hover:text-danger"
                        aria-label={m.reminders.delete}
                        onClick={() => deleteReminder(item.id)}
                      >
                        <Trash2 className="size-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
