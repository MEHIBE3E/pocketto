import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button, Field, TextArea, TextInput } from "@/components/ui";
import { usePocket } from "@/lib/store";

export function BotsView() {
  const bots = usePocket((state) => state.bots);
  const chats = usePocket((state) => state.chats);
  const openBotChat = usePocket((state) => state.openBotChat);
  const addBot = usePocket((state) => state.addBot);
  const removeBot = usePocket((state) => state.removeBot);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [brief, setBrief] = useState("");

  function saveBot() {
    if (!name.trim() || !brief.trim()) return;
    addBot({ name, role: role.trim() || "Vlastní", brief });
    setName("");
    setRole("");
    setBrief("");
    setOpen(false);
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <h1 className="font-medium">Boti</h1>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild>
            <Button variant="primary">Nový bot</Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim" />
            <Dialog.Content className="fixed top-1/2 left-4 right-4 z-50 max-h-[85dvh] -translate-y-1/2 overflow-y-auto rounded-xl border border-line bg-surface p-4 sm:left-1/2 sm:right-auto sm:w-full sm:max-w-md sm:-translate-x-1/2">
              <Dialog.Title className="font-display text-xl">Nový bot</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted">
                Vlastní role. Rozhovor s ním zůstane v tomto prohlížeči.
              </Dialog.Description>
              <form
                className="mt-4 flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveBot();
                }}
              >
                <Field label="Jméno">
                  <TextInput value={name} onChange={(event) => setName(event.target.value)} maxLength={32} required />
                </Field>
                <Field label="Role">
                  <TextInput value={role} onChange={(event) => setRole(event.target.value)} maxLength={32} placeholder="Třeba kuchař" />
                </Field>
                <Field label="Jak má mluvit">
                  <TextArea value={brief} onChange={(event) => setBrief(event.target.value)} maxLength={400} required />
                </Field>
                <div className="flex justify-end gap-2">
                  <Dialog.Close asChild>
                    <Button variant="ghost">Zrušit</Button>
                  </Dialog.Close>
                  <Button type="submit" variant="primary">
                    Vytvořit
                  </Button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <ul className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-3">
          <li>
            <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-4">
              <p className="text-sm text-faint">Společně</p>
              <h2 className="mt-1 text-lg">Tým</h2>
              <p className="mt-2 flex-1 text-sm text-muted">
                Jedna místnost. Kapsa bere hlasy Ady, Mila, Nory a Leoše, když se hodí.
              </p>
              <Button className="mt-4" onClick={() => openBotChat("team")}>
                {chats.some((chat) => chat.botId === "team") ? "Pokračovat" : "Otevřít"}
              </Button>
            </article>
          </li>
          {bots.map((bot) => (
            <li key={bot.id}>
              <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-4">
                <p className="text-sm text-faint">{bot.builtin ? bot.role : `Vlastní · ${bot.role}`}</p>
                <h2 className="mt-1 text-lg">{bot.name}</h2>
                <p className="mt-2 flex-1 text-sm text-muted">{bot.brief}</p>
                <div className="mt-4 flex gap-2">
                  <Button onClick={() => openBotChat(bot.id)}>
                    {chats.some((chat) => chat.botId === bot.id) ? "Pokračovat" : "Otevřít"}
                  </Button>
                  {bot.builtin ? null : (
                    <Button variant="danger" onClick={() => removeBot(bot.id)}>
                      Smazat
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
