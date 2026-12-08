import { applyTool, parseToolArgs } from "@/lib/apply-tool";
import { runAgentTurn } from "@/lib/agent-client";
import { presentBot } from "@/lib/bots";
import { pocketContext, toolsForCaps } from "@/lib/context";
import { dict } from "@/lib/i18n";
import { beginTurn, usePocket, useRun } from "@/lib/store";
import type { Persona, Step } from "@/lib/types";

function personaFor(botId: string | null): Persona {
  const { bots, locale } = usePocket.getState();
  const copy = dict(locale);
  const roster = bots.map((bot) => presentBot(bot, locale));
  if (botId === "team") {
    return {
      kind: "team",
      name: copy.brand,
      role: copy.bots.team,
      brief: "",
      roster: roster.map((bot) => ({ name: bot.name, role: bot.role, brief: bot.brief })),
    };
  }
  const bot = roster.find((item) => item.id === botId);
  if (!bot) return { kind: "kapsa", name: copy.brand, role: copy.defaults.agentRole, brief: "", roster: [] };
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

function stepLabel(name: string, locale: string): string {
  const steps = dict(locale).agent.steps;
  switch (name) {
    case "create_reminder":
      return steps.reminder;
    case "complete_reminder":
      return steps.done;
    case "create_note":
      return steps.note;
    case "create_event":
      return steps.event;
    case "build_mini_app":
      return steps.app;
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
    const first = await runAgentTurn(
      {
        persona: personaFor(botId),
        history: prior,
        context: pocketContext(state, caps, state.locale),
        tools: toolsForCaps(caps),
        toolRound: null,
        locale: state.locale,
      },
      { signal: controller.signal },
    );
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
      const effect = applyTool(data, caps, call.name, parseToolArgs(call.arguments), usePocket.getState().locale);
      if (effect.patch) data = { ...data, ...effect.patch };
      steps.push({
        id: call.id,
        name: stepLabel(call.name, usePocket.getState().locale),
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
    const second = await runAgentTurn(
      {
        persona: personaFor(botId),
        history: prior,
        context: pocketContext(usePocket.getState(), caps, usePocket.getState().locale),
        tools: [],
        toolRound: { assistantText: first.text, calls: first.calls, results },
        locale: usePocket.getState().locale,
      },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    const finalText = !second.ok
      ? second.error
      : second.kind === "message"
        ? second.text
        : second.text || dict(usePocket.getState().locale).agent.saved;
    usePocket.getState().patchMessage(id, messageId, { content: finalText, steps });
  } catch (error) {
    if (controller.signal.aborted) return;
    const message = error instanceof Error ? error.message : dict(usePocket.getState().locale).agent.chatFailed;
    usePocket.getState().appendMessage(id, { role: "assistant", content: message });
  } finally {
    const current = useRun.getState().busyChatId;
    if (current === id || current === "pending") useRun.getState().setBusy(null);
  }
}
