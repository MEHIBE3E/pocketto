import { applyTool, parseToolArgs } from "@/lib/apply-tool";
import { agentTurn } from "@/lib/agent";
import { pocketContext, toolsForCaps } from "@/lib/context";
import { beginTurn, usePocket, useRun } from "@/lib/store";
import type { Persona, Step } from "@/lib/types";

function personaFor(botId: string | null): Persona {
  const { bots } = usePocket.getState();
  if (botId === "team") {
    return {
      kind: "team",
      name: "Kapsa",
      role: "Tým",
      brief: "",
      roster: bots.map((bot) => ({ name: bot.name, role: bot.role, brief: bot.brief })),
    };
  }
  const bot = bots.find((item) => item.id === botId);
  if (!bot) return { kind: "kapsa", name: "Kapsa", role: "Agent", brief: "", roster: [] };
  return { kind: "bot", name: bot.name, role: bot.role, brief: bot.brief, roster: [] };
}

function historyFor(chatId: string) {
  const chat = usePocket.getState().chats.find((item) => item.id === chatId);
  const items = (chat?.messages ?? [])
    .filter((message) => message.role === "user" || message.content.trim())
    .slice(-16)
    .map((message) => ({ role: message.role, content: message.content }));
  while (items[0]?.role === "assistant") items.shift();
  return items;
}

function stepLabel(name: string): string {
  switch (name) {
    case "create_reminder":
      return "Připomínka";
    case "complete_reminder":
      return "Hotovo";
    case "create_note":
      return "Poznámka";
    case "create_event":
      return "Událost";
    case "build_mini_app":
      return "Miniaplikace";
    default:
      return name;
  }
}

export async function runTurn(text: string, botId: string | null, chatId: string | null) {
  const trimmed = text.trim();
  if (!trimmed || useRun.getState().busyChatId) return;
  useRun.getState().setBusy("pending");
  const store = usePocket.getState();
  const id = chatId && store.chats.some((chat) => chat.id === chatId) ? chatId : store.createChat(botId);
  store.appendMessage(id, { role: "user", content: trimmed });
  const controller = beginTurn();
  useRun.getState().setBusy(id);
  try {
    const state = usePocket.getState();
    const caps = state.caps;
    const prior = historyFor(id);
    const first = await agentTurn({
      data: {
        persona: personaFor(botId),
        history: prior,
        context: pocketContext(state, caps),
        tools: toolsForCaps(caps),
        toolRound: null,
      },
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    if (!first.ok || first.kind === "message") {
      usePocket.getState().appendMessage(id, {
        role: "assistant",
        content: first.ok ? first.text : first.error,
      });
      return;
    }

    let data = {
      reminders: usePocket.getState().reminders,
      notes: usePocket.getState().notes,
      events: usePocket.getState().events,
      apps: usePocket.getState().apps,
    };
    const steps: Step[] = [];
    const results: { id: string; content: string }[] = [];
    for (const call of first.calls) {
      const effect = applyTool(data, caps, call.name, parseToolArgs(call.arguments));
      if (effect.patch) data = { ...data, ...effect.patch };
      steps.push({
        id: call.id,
        name: stepLabel(call.name),
        summary: effect.summary,
        ok: effect.ok,
        appId: effect.appId,
      });
      results.push({ id: call.id, content: effect.summary });
    }
    usePocket.setState(data);
    if (steps.some((step) => step.appId)) {
      const opened = steps.find((step) => step.appId)?.appId ?? null;
      if (opened) usePocket.getState().setOpenApp(opened);
    }
    const messageId = usePocket.getState().appendMessage(id, {
      role: "assistant",
      content: first.text,
      steps,
    });
    const second = await agentTurn({
      data: {
        persona: personaFor(botId),
        history: prior,
        context: pocketContext(usePocket.getState(), caps),
        tools: [],
        toolRound: { assistantText: first.text, calls: first.calls, results },
      },
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    const finalText = !second.ok
      ? second.error
      : second.kind === "message"
        ? second.text
        : second.text || "Uloženo.";
    usePocket.getState().patchMessage(id, messageId, { content: finalText, steps });
  } catch (error) {
    if (controller.signal.aborted) return;
    const message = error instanceof Error ? error.message : "Rozhovor se nepodařil.";
    usePocket.getState().appendMessage(id, { role: "assistant", content: message });
  } finally {
    const current = useRun.getState().busyChatId;
    if (current === id || current === "pending") useRun.getState().setBusy(null);
  }
}
