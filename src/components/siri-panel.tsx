import { useContext, useEffect, useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { OsContext } from "@/components/frame";
import { ShortcutsPanel } from "@/components/shortcuts-panel";
import { Button, TextInput } from "@/components/ui";
import { buildCalendar, downloadCalendar } from "@/lib/commands";
import { runPhrase } from "@/lib/launch";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";

export function SiriPanel() {
  const os = useContext(OsContext);
  const ios = os === "ios";
  const auto = usePocket((state) => state.auto);
  const setAuto = usePocket((state) => state.setAuto);
  const log = usePocket((state) => state.siriLog);
  const events = usePocket((state) => state.events);
  const reminders = usePocket((state) => state.reminders);
  const setNotice = usePocket((state) => state.setNotice);
  const { m } = useI18n();
  const [phrase, setPhrase] = useState("");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState("");
  const [perm, setPerm] = useState<NotificationPermission | "off">("off");

  useEffect(() => {
    setOrigin(`${window.location.origin}${window.location.pathname}`);
    setPerm(typeof Notification === "undefined" ? "denied" : Notification.permission);
  }, []);

  async function enableNotify(next: boolean) {
    if (!next) {
      setAuto("notify", false);
      return;
    }
    if (typeof Notification === "undefined") {
      setNotice(m.siri.noNotify);
      return;
    }
    const result = await Notification.requestPermission();
    setPerm(result);
    setAuto("notify", result === "granted");
    if (result !== "granted") {
      setNotice(ios ? m.siri.iosNotify : m.siri.blockedNotify);
    }
  }

  async function copy(id: string, query: string) {
    const link = `${origin}?${query}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(id);
      window.setTimeout(() => setCopied((current) => (current === id ? "" : current)), 1600);
    } catch {
      setNotice(m.siri.copyBlocked);
    }
  }

  function shareCalendar() {
    const body = buildCalendar(events, reminders);
    if (!body) {
      setNotice(m.siri.calendarEmpty);
      return;
    }
    const file = new File([body], "pocketto.ics", { type: "text/calendar" });
    if (navigator.canShare?.({ files: [file] })) {
      void navigator.share({ files: [file], title: "Pocketto" }).catch(() => downloadCalendar(body));
      return;
    }
    downloadCalendar(body);
    setNotice(ios ? m.siri.calendarIos : m.siri.calendarFile);
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-sm text-muted">
        {ios ? m.siri.iosLead : m.siri.otherLead}
      </p>
      <ShortcutsPanel />
      <form
        className="flex min-w-0 flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!phrase.trim()) return;
          void runPhrase(phrase);
          setPhrase("");
        }}
      >
        <TextInput
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
          placeholder={m.siri.placeholder}
          aria-label={m.siri.sentence}
        />
        <Button type="submit" variant="primary" className="self-start" disabled={!phrase.trim()}>
          {m.siri.run}
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {m.siri.trials.map((trial) => (
          <button
            key={trial}
            type="button"
            className="min-h-11 w-full rounded-md bg-surface px-3 py-2 text-left text-sm text-muted"
            onClick={() => void runPhrase(trial)}
          >
            {trial}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
        <div>
          <p className="text-sm">{m.siri.notify}</p>
          <p className="text-sm text-faint">{perm === "granted" ? m.siri.notifyOn : m.siri.notifyOff}</p>
        </div>
        <Switch.Root
          checked={auto.notify}
          onCheckedChange={(value) => void enableNotify(value)}
          className="relative h-6 w-11 shrink-0 rounded-full bg-raised data-[state=checked]:bg-accent"
          aria-label={m.siri.notifyAria}
        >
          <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-ink" />
        </Switch.Root>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
        <div>
          <p className="text-sm">{m.siri.morning}</p>
          <p className="text-sm text-faint">{m.siri.morningHint}</p>
        </div>
        <Switch.Root
          checked={auto.morning}
          onCheckedChange={(value) => setAuto("morning", value)}
          className="relative h-6 w-11 shrink-0 rounded-full bg-raised data-[state=checked]:bg-accent"
          aria-label={m.siri.morningAria}
        >
          <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-ink" />
        </Switch.Root>
      </div>
      <Button variant="quiet" className="self-start" onClick={shareCalendar}>
        {m.siri.calendar}
      </Button>
      <div className="flex flex-col gap-3">
        {m.siri.recipes.map((recipe) => (
          <article key={recipe.id} className="min-w-0 rounded-lg border border-line p-3">
            <h2 className="font-medium">{recipe.title}</h2>
            <p className="mt-2 text-sm text-muted">{recipe.steps}</p>
            <p className="mt-2 break-all font-mono text-xs text-faint">
              {origin}?{recipe.query}
            </p>
            <Button variant="ghost" className="mt-2 px-0" onClick={() => void copy(recipe.id, recipe.query)}>
              {copied === recipe.id ? m.siri.copied : m.siri.copy}
            </Button>
          </article>
        ))}
      </div>
      {log.length ? (
        <ul className="flex flex-col gap-2">
          {log.map((entry) => (
            <li key={entry.id} className="rounded-md bg-surface px-3 py-2 text-sm">
              <p>{entry.phrase}</p>
              <p className="text-faint">{entry.summary}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-faint">{m.siri.empty}</p>
      )}
    </div>
  );
}
