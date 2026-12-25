import { useEffect, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Menu, Paperclip, Pencil, Pin, PinOff, Share2, Trash2, X } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { Mascot } from "@/components/mascot";
import { ProviderPicker, providerTitle } from "@/components/provider-picker";
import { Button, TextArea, TextInput } from "@/components/ui";
import { fileToAttachment, pickFiles, pickFromCamera, pickFromGallery } from "@/lib/attachments";
import { nativeFileSrc } from "@/lib/pocketto-native";
import { hydrateAttachmentDataUrl } from "@/lib/share-intake";
import { presentBot } from "@/lib/bots";
import { fill, LOCALE_META, type Locale } from "@/lib/i18n";
import { activeProviderHasKey } from "@/lib/providers";
import { runTurn } from "@/lib/run-turn";
import { chatToMarkdown, shareFile } from "@/lib/share";
import { stopTurn, usePocket, useRun } from "@/lib/store";
import type { Dict } from "@/lib/i18n";
import type { Bot, Chat, ChatAttachment } from "@/lib/types";
import { useI18n } from "@/lib/use-i18n";
import { cn } from "@/lib/cn";

function untitled(title: string): boolean {
  const value = title.trim();
  return value.length === 0 || value === "Nový rozhovor" || value === "New chat";
}

function speakerName(botId: string | null, bots: Bot[], team: string, brand: string): string {
  if (botId === "team") return team;
  if (!botId) return brand;
  return bots.find((bot) => bot.id === botId)?.name ?? brand;
}

function suggestionsFor(botId: string | null, copy: Dict["chat"]["suggestions"]): string[] {
  switch (botId) {
    case "ada":
      return copy.ada;
    case "milo":
      return copy.milo;
    case "nora":
      return copy.nora;
    case "leos":
      return copy.leos;
    case "team":
      return copy.team;
    default:
      return copy.kapsa;
  }
}

function formatWhen(ts: number, locale: Locale, yesterday: string): string {
  const date = new Date(ts);
  const now = new Date();
  const intl = LOCALE_META[locale].intl;
  const time = date.toLocaleTimeString(intl, { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return time;
  const previous = new Date(now);
  previous.setDate(now.getDate() - 1);
  if (date.toDateString() === previous.toDateString()) return fill(yesterday, { time });
  return date.toLocaleDateString(intl, { day: "numeric", month: "short" });
}

function ChatList({ onPick }: { onPick: () => void }) {
  const chats = usePocket((state) => state.chats);
  const activeId = usePocket((state) => state.activeChatId);
  const bots = usePocket((state) => state.bots);
  const setActive = usePocket((state) => state.setActive);
  const deleteChat = usePocket((state) => state.deleteChat);
  const createChat = usePocket((state) => state.createChat);
  const pinChat = usePocket((state) => state.pinChat);
  const renameChat = usePocket((state) => state.renameChat);
  const setNotice = usePocket((state) => state.setNotice);
  const { locale, m } = useI18n();
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const shown = bots.map((bot) => presentBot(bot, locale));

  const needle = query.trim().toLowerCase();
  const ordered = [...chats]
    .filter((chat) => {
      if (!needle) return true;
      if (chat.title.toLowerCase().includes(needle)) return true;
      return chat.messages.some((message) => message.content.toLowerCase().includes(needle));
    })
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt);

  async function exportChat(chat: Chat) {
    const speaker = speakerName(chat.botId, shown, m.chat.team, m.brand);
    const markdown = chatToMarkdown(chat, speaker);
    const filename = `${(chat.title || speaker).replace(/[^\w\-]+/g, "_").slice(0, 40) || "chat"}.md`;
    const result = await shareFile(filename, markdown, "text/markdown", chat.title || speaker);
    setNotice(result === "copied" ? m.chat.exportCopied : result === "failed" ? m.pocket.shareFailed : m.chat.exportShared);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <p className="text-sm text-muted">{m.chat.list}</p>
        <Button
          variant="ghost"
          className="h-11 px-3"
          onClick={() => {
            createChat();
            onPick();
          }}
        >
          {m.chat.new}
        </Button>
      </div>
      <div className="px-4 pb-2">
        <TextInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={m.chat.searchPlaceholder}
          aria-label={m.chat.searchPlaceholder}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {ordered.length === 0 ? (
          <p className="px-2 text-sm text-faint">{m.chat.empty}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {ordered.map((chat) => (
              <li key={chat.id}>
                <div className={cn("flex items-center gap-1 rounded-md", chat.id === activeId ? "bg-raised" : "hover:bg-surface")}>
                  <button
                    type="button"
                    className="grid h-11 w-11 shrink-0 place-items-center text-faint"
                    aria-label={chat.pinned ? m.chat.unpin : m.chat.pin}
                    onClick={() => pinChat(chat.id)}
                  >
                    {chat.pinned ? <Pin className="size-4 text-ink" /> : <PinOff className="size-4" />}
                  </button>
                  <button
                    type="button"
                    className="min-w-0 flex-1 px-1 py-2 text-left"
                    onClick={() => {
                      setActive(chat.id);
                      onPick();
                    }}
                  >
                    <span className="block truncate text-sm">{chat.title || m.chat.new}</span>
                    <span className="block truncate text-sm text-faint">
                      {speakerName(chat.botId, shown, m.chat.team, m.brand)} · {formatWhen(chat.updatedAt, locale, m.chat.yesterday)}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="grid h-11 w-11 shrink-0 place-items-center text-faint"
                    aria-label={m.chat.rename}
                    onClick={() => {
                      const next = window.prompt(m.chat.renamePrompt, chat.title);
                      if (next == null) return;
                      renameChat(chat.id, next);
                    }}
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="grid h-11 w-11 shrink-0 place-items-center text-faint"
                    aria-label={m.chat.export}
                    onClick={() => void exportChat(chat)}
                  >
                    <Share2 className="size-4" />
                  </button>
                  {pendingDelete === chat.id ? (
                    <button
                      type="button"
                      className="h-11 shrink-0 px-3 text-sm text-danger"
                      onClick={() => deleteChat(chat.id)}
                    >
                      {m.chat.delete}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="grid h-11 w-11 shrink-0 place-items-center text-faint"
                      aria-label={m.chat.deleteChat}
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
  const providers = usePocket((state) => state.providers);
  const activeProvider = usePocket((state) => state.activeProvider);
  const busyId = useRun((state) => state.busyChatId);
  const chat: Chat | undefined = chats.find((item) => item.id === activeId);
  const { locale, m } = useI18n();
  const shown = bots.map((bot) => presentBot(bot, locale));
  const name = speakerName(chat?.botId ?? null, shown, m.chat.team, m.brand);
  const titled = Boolean(chat?.title && !untitled(chat.title));
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const composerAttachments = usePocket((state) => state.composerAttachments);
  const setComposerAttachments = usePocket((state) => state.setComposerAttachments);
  const [attachOpen, setAttachOpen] = useState(false);

  useEffect(() => {
    if (!composerAttachments.length) return;
    setAttachments((current) => [...composerAttachments, ...current].slice(0, 8));
    setComposerAttachments([]);
  }, [composerAttachments, setComposerAttachments]);
  const scroller = useRef<HTMLDivElement>(null);
  const busy = Boolean(busyId);
  const bot = shown.find((item) => item.id === chat?.botId);
  const provider = bot?.provider || activeProvider;
  const model = bot?.model || providers[provider]?.model || "";
  const keyed = activeProviderHasKey(providers, provider);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [chat?.messages.length, busy, attachments.length]);

  async function addFiles(files: File[]) {
    const next: ChatAttachment[] = [];
    for (const file of files) {
      try {
        next.push(await fileToAttachment(file));
      } catch {
        /* skip unreadable files */
      }
    }
    if (next.length) setAttachments((current) => [...current, ...next].slice(0, 8));
  }

  async function send(text: string) {
    const value = text.trim();
    if ((!value && attachments.length === 0) || busy) return;
    const pending: ChatAttachment[] = [];
    for (const item of attachments) {
      if (item.kind === "image" && !item.dataUrl && item.uri) {
        const dataUrl = await hydrateAttachmentDataUrl(item);
        pending.push(dataUrl ? { ...item, dataUrl } : item);
      } else {
        pending.push(item);
      }
    }
    setDraft("");
    setAttachments([]);
    setAttachOpen(false);
    await runTurn(value, chat?.botId ?? null, chat?.id ?? null, pending);
  }

  return (
    <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-2">
        <button type="button" className="grid h-11 w-11 place-items-center" aria-label={m.chat.list} onClick={() => setListOpen(true)}>
          <Menu className="size-5" strokeWidth={1.75} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{titled ? chat?.title : name}</p>
          <p className="truncate text-sm text-faint">
            {keyed ? `${providerTitle(provider, m.settings)} · ${model}` : titled ? `${name} · ${m.chat.free}` : m.chat.freeHere}
          </p>
        </div>
        <ProviderPicker compact />
      </header>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
          {!chat || chat.messages.length === 0 ? (
            <div className="flex flex-col items-start gap-3 pt-4">
              <Mascot size={88} />
              <h1 className="font-display text-3xl leading-none">{m.brand}</h1>
              <p className="text-sm text-muted">{m.chat.tagline}</p>
              <div className="flex w-full flex-col gap-2">
                {suggestionsFor(chat?.botId ?? null, m.chat.suggestions).map((suggestion) => (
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
                {message.attachments?.length ? (
                  <ul className="flex max-w-[95%] flex-wrap gap-2">
                    {message.attachments.map((item) => (
                      <li key={item.id} className="overflow-hidden rounded-md border border-line bg-surface">
                        {item.kind === "image" && (item.dataUrl || item.uri) ? (
                          <img src={item.dataUrl || nativeFileSrc(item.uri)} alt={item.name} className="max-h-40 max-w-[12rem] object-cover" />
                        ) : (
                          <span className="block max-w-[12rem] truncate px-2 py-1 text-xs text-muted">{item.name}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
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
          {busy ? <p className="think text-sm text-muted">{m.chat.thinking}</p> : null}
        </div>
      </div>
      {attachments.length ? (
        <ul className="flex shrink-0 flex-wrap gap-2 border-t border-line px-3 py-2">
          {attachments.map((item) => (
            <li key={item.id} className="flex items-center gap-1 rounded-full border border-line bg-raised px-2 py-1 text-xs">
              {item.kind === "image" && (item.dataUrl || item.uri) ? (
                <img src={item.dataUrl || nativeFileSrc(item.uri)} alt="" className="size-5 rounded-sm object-cover" />
              ) : null}
              <span className="max-w-[8rem] truncate">{item.name}</span>
              <button
                type="button"
                className="grid size-6 place-items-center"
                aria-label={m.chat.removeAttachment}
                onClick={() => setAttachments((current) => current.filter((row) => row.id !== item.id))}
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {attachOpen ? (
        <div className="flex shrink-0 flex-wrap gap-2 border-t border-line px-3 py-2">
          <Button
            variant="ghost"
            className="h-11 px-3"
            onClick={async () => {
              const file = await pickFromCamera();
              if (file) await addFiles([file]);
              setAttachOpen(false);
            }}
          >
            <Camera className="size-4" />
            {m.chat.camera}
          </Button>
          <Button
            variant="ghost"
            className="h-11 px-3"
            onClick={async () => {
              const file = await pickFromGallery();
              if (file) await addFiles([file]);
              setAttachOpen(false);
            }}
          >
            <ImageIcon className="size-4" />
            {m.chat.gallery}
          </Button>
          <Button
            variant="ghost"
            className="h-11 px-3"
            onClick={async () => {
              const files = await pickFiles({ multiple: true });
              await addFiles(files);
              setAttachOpen(false);
            }}
          >
            <Paperclip className="size-4" />
            {m.chat.file}
          </Button>
        </div>
      ) : null}
      <form
        className="flex shrink-0 items-end gap-2 border-t border-line px-3 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <button
          type="button"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-muted"
          aria-label={m.chat.attach}
          aria-expanded={attachOpen}
          onClick={() => setAttachOpen((open) => !open)}
        >
          <Paperclip className="size-5" strokeWidth={1.75} />
        </button>
        <TextArea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={m.chat.message}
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
            {m.chat.stop}
          </Button>
        ) : (
          <Button type="submit" variant="primary" disabled={!draft.trim() && attachments.length === 0}>
            {m.chat.send}
          </Button>
        )}
      </form>
      {listOpen ? (
        <div className="absolute inset-0 z-20 flex bg-scrim">
          <div className="h-full w-[min(100%,20rem)] bg-canvas">
            <ChatList onPick={() => setListOpen(false)} />
          </div>
          <button type="button" className="h-full flex-1" aria-label={m.chat.closeList} onClick={() => setListOpen(false)} />
        </div>
      ) : null}
    </section>
  );
}
