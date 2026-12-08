import { applyTool, parseToolArgs } from "@/lib/apply-tool";
import { runAgentTurn } from "@/lib/agent-client";
import { attachmentPromptBlock } from "@/lib/attachments";
import { presentBot } from "@/lib/bots";
import { pocketContext, toolsForCaps } from "@/lib/context";
import { dict } from "@/lib/i18n";
import { beginTurn, resyncReminderNotifications, usePocket, useRun } from "@/lib/store";
import type { ChatAttachment, ChatMessage, HistoryContentPart, HistoryItem, Persona, Step } from "@/lib/types";

function personaFor(botId: string | null): Persona {
  const { bots, locale, activeProvider, providers } = usePocket.getState();
  const copy = dict(locale);
  const roster = bots.map((bot) => presentBot(bot, locale));
  if (botId === "team") {
    return {
      kind: "team",
      name: copy.brand,
      role: copy.bots.team,
      brief: "",
      roster: roster.map((bot) => ({ name: bot.name, role: bot.role, brief: bot.brief })),
      provider: activeProvider,
      model: providers[activeProvider]?.model ?? null,
    };
  }
  const bot = roster.find((item) => item.id === botId);
  if (!bot) {
    return {
      kind: "kapsa",
      name: copy.brand,
      role: copy.defaults.agentRole,
      brief: "",
      roster: [],
      provider: activeProvider,
      model: providers[activeProvider]?.model ?? null,
    };
  }
  return {
    kind: "bot",
    name: bot.name,
    role: bot.role,
    brief: bot.brief,
    roster: [],
    provider: bot.provider || activeProvider,
    model: bot.model || providers[bot.provider || activeProvider]?.model || null,
  };
}

function messageToHistory(message: ChatMessage): HistoryItem {
  const attachments = message.attachments ?? [];
  const images = attachments.filter((item) => item.kind === "image" && item.dataUrl);
  const files = attachments.filter((item) => item.kind !== "image" || !item.dataUrl);
  const fileBlock = files.length ? attachmentPromptBlock(files) : "";
  const text = [message.content.trim(), fileBlock].filter(Boolean).join("\n\n");

  if (!images.length) {
    return { role: message.role, content: text || message.content };
  }

  const parts: HistoryContentPart[] = [];
  if (text) parts.push({ type: "text", text });
  for (const image of images) {
    if (image.dataUrl) parts.push({ type: "image_url", image_url: { url: image.dataUrl } });
  }
  if (!parts.length) parts.push({ type: "text", text: message.content || dict(usePocket.getState().locale).chat.attachmentOnly });
  return { role: message.role, content: parts };
}

function historyFor(chatId: string): HistoryItem[] {
  const chat = usePocket.getState().chats.find((item) => item.id === chatId);
  const items = (chat?.messages ?? [])
    .filter((message) => message.role === "user" || message.content.trim() || (message.attachments?.length ?? 0) > 0)
    .slice(-16)
    .map(messageToHistory);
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

export async function runTurn(
  text: string,
  botId: string | null,
  chatId: string | null,
  attachments: ChatAttachment[] = [],
) {
  const trimmed = text.trim();
  if ((!trimmed && attachments.length === 0) || useRun.getState().busyChatId) return;
  useRun.getState().setBusy("pending");
  const store = usePocket.getState();
  const id = chatId && store.chats.some((chat) => chat.id === chatId) ? chatId : store.createChat(botId);
  const content = trimmed || (attachments.length ? dict(store.locale).chat.attachmentOnly : "");
  store.appendMessage(id, {
    role: "user",
    content,
    attachments: attachments.length ? attachments : undefined,
  });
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
    resyncReminderNotifications();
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
