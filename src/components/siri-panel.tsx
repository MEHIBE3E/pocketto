import { useContext, useEffect, useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { OsContext } from "@/components/frame";
import { Button, TextInput } from "@/components/ui";
import { buildCalendar, downloadCalendar } from "@/lib/commands";
import { runPhrase } from "@/lib/launch";
import { usePocket } from "@/lib/store";

const TRIALS = [
  "Připomeň mi zítra v 9 koupit mléko",
  "Poznámka: nápady na večeři",
  "Událost zítra 18:00 večeře",
  "Co mám dnes",
  "Otevři nákup",
];

const RECIPES = [
  {
    id: "veta",
    title: "Věta pro Siri",
    steps: "Zkratky: Diktovat text, pak Otevřít URL. Za text= vlož proměnnou Diktovaný text. Pojmenuj zkratku Kapsa a přidej ji do Siri.",
    query: "akce=veta&text=",
  },
  {
    id: "pripomen",
    title: "Jen připomínka",
    steps: "Stejný postup. Siri nadiktuje jen text připomínky, čas můžeš doplnit parametrem kdy.",
    query: "akce=pripomen&text=",
  },
  {
    id: "prehled",
    title: "Ranní přehled",
    steps: "Zkratky → Automatizace → Denní doba → Otevřít URL. Kapsa ukáže, co dnes visí.",
    query: "akce=prehled",
  },
];

export function SiriPanel() {
  const os = useContext(OsContext);
  const ios = os === "ios";
  const auto = usePocket((state) => state.auto);
  const setAuto = usePocket((state) => state.setAuto);
  const log = usePocket((state) => state.siriLog);
  const events = usePocket((state) => state.events);
  const reminders = usePocket((state) => state.reminders);
  const setNotice = usePocket((state) => state.setNotice);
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
      setNotice("Tento prohlížeč oznámení neumí.");
      return;
    }
    const result = await Notification.requestPermission();
    setPerm(result);
    setAuto("notify", result === "granted");
    if (result !== "granted") {
      setNotice(ios ? "iPhone pustí oznámení, až je Kapsa na ploše a povolená." : "Oznámení jsou zakázaná.");
    }
  }

  async function copy(id: string, query: string) {
    const link = `${origin}?${query}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(id);
      window.setTimeout(() => setCopied((current) => (current === id ? "" : current)), 1600);
    } catch {
      setNotice("Kopírování prohlížeč zablokoval. Odkaz je pod receptem.");
    }
  }

  function shareCalendar() {
    const body = buildCalendar(events, reminders);
    if (!body) {
      setNotice("Není co vložit do Kalendáře. Nejdřív přidej termín.");
      return;
    }
    const file = new File([body], "kapsa.ics", { type: "text/calendar" });
    if (navigator.canShare?.({ files: [file] })) {
      void navigator.share({ files: [file], title: "Kapsa" }).catch(() => downloadCalendar(body));
      return;
    }
    downloadCalendar(body);
    setNotice(ios ? "Otevři soubor a dej Přidat vše. Siri pak termíny zná z Kalendáře." : "Soubor kapsa.ics je stažený.");
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-sm text-muted">
        {ios
          ? "Siri Kapsa přímo neregistruje. Ve Zkratkách otevře větu tady a Kapsa ji vyřídí zdarma, bez účtu."
          : "Věty běží přímo tady. Siri je na verzi iOS a mluví sem přes Zkratky."}
      </p>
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
          placeholder="Připomeň mi mléko"
          aria-label="Věta"
        />
        <Button type="submit" variant="primary" className="self-start" disabled={!phrase.trim()}>
          Spustit větu
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {TRIALS.map((trial) => (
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
          <p className="text-sm">Oznámení připomínek</p>
          <p className="text-sm text-faint">{perm === "granted" ? "Povoleno" : "Až je Kapsa otevřená"}</p>
        </div>
        <Switch.Root
          checked={auto.notify}
          onCheckedChange={(value) => void enableNotify(value)}
          className="relative h-6 w-11 shrink-0 rounded-full bg-raised data-[state=checked]:bg-accent"
          aria-label="Oznámení"
        >
          <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-ink" />
        </Switch.Root>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
        <div>
          <p className="text-sm">Ranní přehled</p>
          <p className="text-sm text-faint">Mezi 6. a 11. hodinou, jednou denně.</p>
        </div>
        <Switch.Root
          checked={auto.morning}
          onCheckedChange={(value) => setAuto("morning", value)}
          className="relative h-6 w-11 shrink-0 rounded-full bg-raised data-[state=checked]:bg-accent"
          aria-label="Ranní přehled"
        >
          <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-ink" />
        </Switch.Root>
      </div>
      <Button variant="quiet" className="self-start" onClick={shareCalendar}>
        Do Kalendáře Apple
      </Button>
      <div className="flex flex-col gap-3">
        {RECIPES.map((recipe) => (
          <article key={recipe.id} className="min-w-0 rounded-lg border border-line p-3">
            <h2 className="font-medium">{recipe.title}</h2>
            <p className="mt-2 text-sm text-muted">{recipe.steps}</p>
            <p className="mt-2 break-all font-mono text-xs text-faint">
              {origin}?{recipe.query}
            </p>
            <Button variant="ghost" className="mt-2 px-0" onClick={() => void copy(recipe.id, recipe.query)}>
              {copied === recipe.id ? "Zkopírováno" : "Kopírovat odkaz"}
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
        <p className="text-sm text-faint">Zatím žádná věta.</p>
      )}
    </div>
  );
}
