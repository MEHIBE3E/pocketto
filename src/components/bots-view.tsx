import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ProviderPicker, providerTitle } from "@/components/provider-picker";
import { Button, Field, TextArea, TextInput } from "@/components/ui";
import { presentBot } from "@/lib/bots";
import { PROVIDER_IDS } from "@/lib/providers";
import { shareFile, shareText } from "@/lib/share";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import { cn } from "@/lib/cn";
import type { AiProviderId, Bot } from "@/lib/types";

const COLORS = ["#ff5a36", "#2f9ed8", "#3d9a6a", "#8b6cf0", "#6b7380", "#e8b923"];

type BotDraft = {
  name: string;
  role: string;
  brief: string;
  emoji: string;
  color: string;
  provider: AiProviderId | "";
  model: string;
};

const emptyDraft = (): BotDraft => ({
  name: "",
  role: "",
  brief: "",
  emoji: "",
  color: "",
  provider: "",
  model: "",
});

function fromBot(bot: Bot): BotDraft {
  return {
    name: bot.name,
    role: bot.role,
    brief: bot.brief,
    emoji: bot.emoji ?? "",
    color: bot.color ?? "",
    provider: bot.provider ?? "",
    model: bot.model ?? "",
  };
}

export function BotsView() {
  const bots = usePocket((state) => state.bots);
  const chats = usePocket((state) => state.chats);
  const openBotChat = usePocket((state) => state.openBotChat);
  const addBot = usePocket((state) => state.addBot);
  const updateBot = usePocket((state) => state.updateBot);
  const removeBot = usePocket((state) => state.removeBot);
  const importBot = usePocket((state) => state.importBot);
  const setNotice = usePocket((state) => state.setNotice);
  const activeProvider = usePocket((state) => state.activeProvider);
  const providers = usePocket((state) => state.providers);
  const { locale, m } = useI18n();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BotDraft>(emptyDraft);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const shown = bots.map((bot) => presentBot(bot, locale));

  function openCreate() {
    setEditingId(null);
    setDraft(emptyDraft());
    setOpen(true);
  }

  function openEdit(bot: Bot) {
    setEditingId(bot.id);
    setDraft(fromBot(presentBot(bot, locale)));
    setOpen(true);
  }

  function saveBot() {
    if (!draft.name.trim() || !draft.brief.trim()) return;
    const payload = {
      name: draft.name,
      role: draft.role,
      brief: draft.brief,
      emoji: draft.emoji || undefined,
      color: draft.color || undefined,
      provider: draft.provider ? draft.provider : null,
      model: draft.model.trim() ? draft.model.trim() : null,
    };
    if (editingId) updateBot(editingId, payload);
    else addBot(payload);
    setDraft(emptyDraft());
    setEditingId(null);
    setOpen(false);
  }

  async function shareBot(bot: Bot) {
    const payload = {
      type: "pocketto-bot",
      name: bot.name,
      role: bot.role,
      brief: bot.brief,
      emoji: bot.emoji ?? "",
      color: bot.color ?? "",
      provider: bot.provider ?? null,
      model: bot.model ?? null,
    };
    const json = JSON.stringify(payload, null, 2);
    const filename = `${bot.name.replace(/[^\w\-]+/g, "_") || "bot"}.json`;
    const fileResult = await shareFile(filename, json, "application/json", bot.name);
    if (fileResult === "failed") {
      const textResult = await shareText(bot.name, json);
      setNotice(textResult === "failed" ? m.pocket.shareFailed : m.pocket.shared);
      return;
    }
    setNotice(fileResult === "copied" ? m.pocket.copied : m.pocket.shared);
  }

  const pickerProvider = draft.provider || activeProvider;
  const pickerModel = draft.model || providers[pickerProvider]?.model || "";

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <h1 className="font-medium">{m.bots.title}</h1>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setImportOpen(true)}>
            {m.bots.import}
          </Button>
          <Button variant="primary" onClick={openCreate}>
            {m.bots.new}
          </Button>
        </div>
      </header>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim" />
          <Dialog.Content className="fixed top-1/2 left-4 right-4 z-50 max-h-[85dvh] -translate-y-1/2 overflow-y-auto rounded-xl border border-line bg-surface p-4 sm:left-1/2 sm:right-auto sm:w-full sm:max-w-md sm:-translate-x-1/2">
            <Dialog.Title className="font-display text-xl">{editingId ? m.bots.edit : m.bots.new}</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted">{m.bots.intro}</Dialog.Description>
            <form
              className="mt-4 flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                saveBot();
              }}
            >
              <Field label={m.bots.name}>
                <TextInput value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} maxLength={32} required />
              </Field>
              <Field label={m.bots.role}>
                <TextInput
                  value={draft.role}
                  onChange={(event) => setDraft({ ...draft, role: event.target.value })}
                  maxLength={32}
                  placeholder={m.bots.rolePlaceholder}
                />
              </Field>
              <Field label={m.bots.emoji}>
                <TextInput value={draft.emoji} onChange={(event) => setDraft({ ...draft, emoji: event.target.value })} maxLength={8} />
              </Field>
              <Field label={m.bots.color}>
                <div className="flex flex-wrap gap-2">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={color}
                      aria-pressed={draft.color === color}
                      onClick={() => setDraft({ ...draft, color: draft.color === color ? "" : color })}
                      className={cn("size-8 rounded-full border", draft.color === color ? "border-ink" : "border-line")}
                      style={{ background: color }}
                    />
                  ))}
                </div>
              </Field>
              <Field label={m.bots.systemPrompt}>
                <TextArea value={draft.brief} onChange={(event) => setDraft({ ...draft, brief: event.target.value })} maxLength={4000} required />
              </Field>
              <Field label={m.bots.provider}>
                <select
                  className="h-11 w-full rounded-md border border-line bg-canvas px-3 text-sm text-ink"
                  value={draft.provider}
                  onChange={(event) => setDraft({ ...draft, provider: event.target.value as AiProviderId | "" })}
                >
                  <option value="">{m.bots.defaultModel}</option>
                  {PROVIDER_IDS.map((id) => (
                    <option key={id} value={id}>
                      {providerTitle(id, m.settings)}
                    </option>
                  ))}
                </select>
              </Field>
              <ProviderPicker
                compact
                showProvider={false}
                providerId={pickerProvider}
                model={pickerModel}
                onModel={(id) => setDraft({ ...draft, model: id })}
              />
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild>
                  <Button variant="ghost">{m.bots.cancel}</Button>
                </Dialog.Close>
                <Button type="submit" variant="primary">
                  {m.bots.create}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={importOpen} onOpenChange={setImportOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim" />
          <Dialog.Content className="fixed top-1/2 left-4 right-4 z-50 max-h-[85dvh] -translate-y-1/2 overflow-y-auto rounded-xl border border-line bg-surface p-4 sm:left-1/2 sm:right-auto sm:w-full sm:max-w-md sm:-translate-x-1/2">
            <Dialog.Title className="font-display text-xl">{m.bots.import}</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted">{m.bots.importPaste}</Dialog.Description>
            <form
              className="mt-4 flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  const parsed = JSON.parse(importText) as unknown;
                  if (!importBot(parsed)) throw new Error("invalid");
                  setImportText("");
                  setImportOpen(false);
                  setNotice(m.bots.importOk);
                } catch {
                  setNotice(m.bots.importFail);
                }
              }}
            >
              <Field label={m.bots.importPaste}>
                <TextArea value={importText} onChange={(event) => setImportText(event.target.value)} required />
              </Field>
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild>
                  <Button variant="ghost">{m.bots.cancel}</Button>
                </Dialog.Close>
                <Button type="submit" variant="primary">
                  {m.bots.import}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <ul className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-3">
          <li>
            <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-4">
              <p className="text-sm text-faint">{m.bots.together}</p>
              <h2 className="mt-1 text-lg">{m.bots.team}</h2>
              <p className="mt-2 flex-1 text-sm text-muted">{m.bots.teamBody}</p>
              <Button className="mt-4" onClick={() => openBotChat("team")}>
                {chats.some((chat) => chat.botId === "team") ? m.bots.continue : m.bots.open}
              </Button>
            </article>
          </li>
          {shown.map((bot) => (
            <li key={bot.id}>
              <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-4" style={bot.color ? { borderColor: bot.color } : undefined}>
                <p className="text-sm text-faint">
                  {bot.emoji ? `${bot.emoji} ` : ""}
                  {bot.builtin || bot.role === "Vlastní" || bot.role === "Custom" ? (bot.builtin ? bot.role : m.defaults.customRole) : `${m.defaults.customRole} · ${bot.role}`}
                </p>
                <h2 className="mt-1 text-lg">{bot.name}</h2>
                <p className="mt-2 flex-1 text-sm text-muted">{bot.brief}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => openBotChat(bot.id)}>
                    {chats.some((chat) => chat.botId === bot.id) ? m.bots.continue : m.bots.open}
                  </Button>
                  <Button variant="ghost" onClick={() => openEdit(bot)}>
                    {m.bots.edit}
                  </Button>
                  <Button variant="ghost" onClick={() => void shareBot(bot)}>
                    {m.bots.share}
                  </Button>
                  {bot.builtin ? null : (
                    <Button variant="danger" onClick={() => removeBot(bot.id)}>
                      {m.bots.delete}
                    </Button>
                  )}
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
