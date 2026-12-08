import { useEffect, useRef, useState } from "react";
import { Menu, Trash2 } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { Button, TextArea } from "@/components/ui";
import { runTurn } from "@/lib/run-turn";
import { stopTurn, usePocket, useRun } from "@/lib/store";
import type { Bot, Chat } from "@/lib/types";
import { cn } from "@/lib/cn";

function speakerName(botId: string | null, bots: Bot[]): string {
  if (botId === "team") return "Tým";
  if (!botId) return "Kapsa";
  return bots.find((bot) => bot.id === botId)?.name ?? "Kapsa";
}

function suggestionsFor(botId: string | null): string[] {
  switch (botId) {
    case "ada":
      return ["Shrň rozdíl mezi spořicím účtem a termínovaným vkladem."];
    case "milo":
      return ["Rozpočítej 18 000 Kč: nájem 11 000, jídlo a zbytek."];
    case "nora":
      return ["Víkend ve Vídni vlakem z Brna, bez drahých hotelů."];
    case "leos":
      return ["Udělej miniaplikaci: počítadlo výdajů na kávu."];
    case "team":
      return ["Naplánujte levný týden: práce, jídlo a jeden výlet."];
    default:
      return [
        "Připomeň mi zítra ráno koupit mléko.",
        "Udělej miniaplikaci s týdenním rozpočtem.",
        "Naplánuj tichý víkend v Brně.",
        "Co mám teď v kapse?",
      ];
  }
}

function formatWhen(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const time = date.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return time;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return `včera ${time}`;
  return date.toLocaleDateString("cs-CZ", { day: "numeric", month: "short" });
}

function ChatList({ onPick }: { onPick: () => void }) {
  const chats = usePocket((state) => state.chats);
  const activeId = usePocket((state) => state.activeChatId);
  const bots = usePocket((state) => state.bots);
  const setActive = usePocket((state) => state.setActive);
  const deleteChat = usePocket((state) => state.deleteChat);
  const createChat = usePocket((state) => state.createChat);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const ordered = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <p className="text-sm text-muted">Rozhovory</p>
        <Button
          variant="ghost"
          className="h-11 px-3"
          onClick={() => {
            createChat(null);
            onPick();
          }}
        >
          Nový
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {ordered.length === 0 ? (
          <p className="px-2 text-sm text-faint">Zatím žádný. Napiš první větu.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {ordered.map((chat) => (
              <li key={chat.id}>
                <div className={cn("flex items-center gap-1 rounded-md", chat.id === activeId ? "bg-raised" : "hover:bg-surface")}>
                  <button
                    type="button"
                    className="min-w-0 flex-1 px-3 py-2 text-left"
                    onClick={() => {
                      setActive(chat.id);
                      onPick();
                    }}
                  >
                    <span className="block truncate text-sm">{chat.title}</span>
                    <span className="block truncate text-sm text-faint">
                      {speakerName(chat.botId, bots)} · {formatWhen(chat.updatedAt)}
                    </span>
                  </button>
                  {pendingDelete === chat.id ? (
                    <button
                      type="button"
                      className="h-11 shrink-0 px-3 text-sm text-danger"
                      onClick={() => deleteChat(chat.id)}
                    >
                      Smazat
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="grid h-11 w-11 shrink-0 place-items-center text-faint"
                      aria-label="Smazat rozhovor"
                      onClick={() => setPendingDelete(chat.id)}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ChatView({ listOpen, setListOpen }: { listOpen: boolean; setListOpen: (open: boolean) => void }) {
  const chats = usePocket((state) => state.chats);
  const activeId = usePocket((state) => state.activeChatId);
  const bots = usePocket((state) => state.bots);
  const busyId = useRun((state) => state.busyChatId);
  const chat: Chat | undefined = chats.find((item) => item.id === activeId);
  const name = speakerName(chat?.botId ?? null, bots);
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const busy = Boolean(busyId);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [chat?.messages.length, busy]);

  async function send(text: string) {
    const value = text.trim();
    if (!value || busy) return;
    setDraft("");
    await runTurn(value, chat?.botId ?? null, chat?.id ?? null);
  }

  return (
    <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-2">
        <button type="button" className="grid h-11 w-11 place-items-center" aria-label="Rozhovory" onClick={() => setListOpen(true)}>
          <Menu className="size-5" strokeWidth={1.75} />
        </button>
        <div className="min-w-0">
          <p className="truncate font-medium">{chat?.title && chat.title !== "Nový rozhovor" ? chat.title : name}</p>
          <p className="truncate text-sm text-faint">
            {chat?.title && chat.title !== "Nový rozhovor" ? `${name} · zdarma` : "Zdarma, v tomto prohlížeči"}
          </p>
        </div>
      </header>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
          {!chat || chat.messages.length === 0 ? (
            <div className="flex flex-col gap-3 pt-6">
              <h1 className="font-display text-3xl leading-none">Kapsa</h1>
              <p className="text-sm text-muted">Osobní agent. Bez kreditů, předplatného i vlastního API klíče.</p>
              <div className="flex flex-col gap-2">
                {suggestionsFor(chat?.botId ?? null).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="rounded-lg border border-line px-3 py-3 text-left text-sm text-muted"
                    onClick={() => void send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            chat.messages.map((message) => (
              <article key={message.id} className={cn("flex flex-col gap-2", message.role === "user" ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "max-w-[95%] rounded-xl px-3 py-2 text-sm",
                    message.role === "user" ? "bg-accent text-accent-ink" : "bg-surface",
                  )}
                >
                  {message.role === "assistant" ? <Markdown text={message.content} /> : <p className="whitespace-pre-wrap">{message.content}</p>}
                </div>
                {message.steps?.length ? (
                  <ul className="flex max-w-[95%] flex-col gap-1 text-sm text-faint">
                    {message.steps.map((step) => (
                      <li key={step.id}>
                        {step.name}: {step.summary}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))
          )}
          {busy ? <p className="think text-sm text-muted">Přemýšlím…</p> : null}
        </div>
      </div>
      <form
        className="flex shrink-0 items-end gap-2 border-t border-line px-3 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <TextArea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Zpráva"
          rows={1}
          className="min-h-11"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send(draft);
            }
          }}
        />
        {busy ? (
          <Button type="button" variant="quiet" onClick={() => stopTurn()}>
            Stop
          </Button>
        ) : (
          <Button type="submit" variant="primary" disabled={!draft.trim()}>
            Poslat
          </Button>
        )}
      </form>
      {listOpen ? (
        <div className="absolute inset-0 z-20 flex bg-scrim">
          <div className="h-full w-[min(100%,20rem)] bg-canvas">
            <ChatList onPick={() => setListOpen(false)} />
          </div>
          <button type="button" className="h-full flex-1" aria-label="Zavřít seznam" onClick={() => setListOpen(false)} />
        </div>
      ) : null}
    </section>
  );
}
