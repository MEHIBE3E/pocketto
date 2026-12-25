import { useEffect, useRef, useState } from "react";
import { AlertCircle, Mic, MicOff, Square } from "lucide-react";
import { Mascot } from "@/components/mascot";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { runTurn } from "@/lib/run-turn";
import { usePocket, useRun } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";
import { voiceErrorKind } from "@/lib/voice-errors";
import {
  listenOnce,
  nativeSpeechAvailable,
  openAppSettings,
  speak,
  speechSupported,
  startWakeListen,
  stopSpeaking,
  ttsSupported,
  type ListenHandle,
} from "@/lib/voice";

type Phase = "idle" | "listening" | "thinking" | "speaking";

export function VoiceView() {
  const { locale, m } = useI18n();
  const voice = usePocket((state) => state.voice);
  const activeChatId = usePocket((state) => state.activeChatId);
  const chats = usePocket((state) => state.chats);
  const busyChatId = useRun((state) => state.busyChatId);
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [transcript, setTranscript] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<"mic" | "speech" | null>(null);
  const listenRef = useRef<ListenHandle | null>(null);
  const wakeRef = useRef<ListenHandle | null>(null);
  const loopRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");

  const setPhaseSafe = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const stopAll = () => {
    loopRef.current = false;
    listenRef.current?.stop();
    listenRef.current = null;
    wakeRef.current?.stop();
    wakeRef.current = null;
    stopSpeaking();
    setActive(false);
    setPhaseSafe("idle");
  };

  const speakAnswer = async (text: string) => {
    if (!text.trim() || !ttsSupported()) return;
    setPhaseSafe("speaking");
    setAnswer(text);
    await speak(text, usePocket.getState().voice, locale);
  };

  const lastAssistant = (chatId: string) => {
    const chat = usePocket.getState().chats.find((item) => item.id === chatId);
    const messages = chat?.messages ?? [];
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === "assistant" && messages[i]!.content.trim()) {
        return messages[i]!.content.trim();
      }
    }
    return "";
  };

  const listenLoop = () => {
    if (!loopRef.current || !speechSupported()) return;
    if (phaseRef.current === "thinking" || phaseRef.current === "speaking") return;
    listenRef.current?.stop();
    setPhaseSafe("listening");
    listenRef.current = listenOnce(
      locale,
      (text) => {
        listenRef.current = null;
        void runHeard(text);
      },
      (err) => {
        if (!loopRef.current) return;
        if (err === "aborted" || err === "no-speech" || err === "CANCELLED" || err === "NO_MATCH") {
          queueMicrotask(() => void listenLoop());
          return;
        }
        const kind = voiceErrorKind(err);
        if (kind === "mic" || kind === "speech") {
          setBanner(kind);
          setError(null);
          loopRef.current = false;
          setActive(false);
          setPhaseSafe("idle");
          return;
        }
        setError(err);
        setPhaseSafe("idle");
        queueMicrotask(() => void listenLoop());
      },
    );
  };

  const runHeard = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTranscript(trimmed);
    setError(null);
    setPhaseSafe("thinking");
    const store = usePocket.getState();
    const chatId = store.activeChatId;
    const botId = chatId
      ? store.chats.find((chat) => chat.id === chatId)?.botId ?? store.defaultBotId
      : store.defaultBotId;
    await runTurn(trimmed, botId, chatId);
    if (!loopRef.current) return;
    const id = usePocket.getState().activeChatId;
    const reply = id ? lastAssistant(id) : "";
    if (reply) await speakAnswer(reply);
    if (!loopRef.current) return;
    setPhaseSafe("idle");
    if (loopRef.current) queueMicrotask(() => void listenLoop());
  };

  const start = () => {
    void (async () => {
      const available = await nativeSpeechAvailable();
      if (!available || !speechSupported()) {
        setBanner("speech");
        setError(null);
        return;
      }
      stopSpeaking();
      wakeRef.current?.stop();
      wakeRef.current = null;
      loopRef.current = true;
      setActive(true);
      setError(null);
      setBanner(null);
      setAnswer("");
      listenLoop();
    })();
  };

  useEffect(() => {
    return () => {
      loopRef.current = false;
      listenRef.current?.stop();
      wakeRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!voice.wakeEnabled || active || !speechSupported()) {
      wakeRef.current?.stop();
      wakeRef.current = null;
      return;
    }
    wakeRef.current = startWakeListen(locale, () => {
      wakeRef.current?.stop();
      wakeRef.current = null;
      start();
    });
    return () => {
      wakeRef.current?.stop();
      wakeRef.current = null;
    };
    // Rebind wake when prefs / locale / active change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.wakeEnabled, active, locale]);

  useEffect(() => {
    if (busyChatId && phaseRef.current === "listening") setPhaseSafe("thinking");
  }, [busyChatId]);

  const chatTitle = chats.find((chat) => chat.id === activeChatId)?.title;
  const phaseLabel =
    phase === "listening"
      ? m.voice.listening
      : phase === "thinking"
        ? m.chat.thinking
        : phase === "speaking"
          ? m.voice.speaking
          : m.voice.handsFree;

  return (
    <section className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-line px-4 py-3">
        <h1 className="os-title font-medium">{m.voice.title}</h1>
        <p className="text-sm text-faint">{m.voice.wakeHint}</p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-4 py-6">
        <div className={cn("bounce-in", phase === "listening" && "think")}>
          <Mascot size={120} title={m.brand} />
        </div>

        <div className="flex flex-col items-center gap-1 text-center">
          <p className="font-display text-lg font-bold text-ink">{phaseLabel}</p>
          {voice.wakeEnabled && !active ? (
            <p className="text-xs text-faint">{m.voice.sayWake}</p>
          ) : null}
          {chatTitle ? <p className="text-xs text-muted">{chatTitle}</p> : null}
        </div>

        <div className="w-full max-w-md space-y-3">
          {transcript ? (
            <div className="rounded-lg bg-raised px-4 py-3 text-sm text-ink">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-faint">{m.voice.transcript}</p>
              <p>{transcript}</p>
            </div>
          ) : (
            <p className="text-center text-sm text-faint">{m.voice.transcript}</p>
          )}
          {answer ? (
            <div className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-faint">{m.brand}</p>
              <p>{answer}</p>
            </div>
          ) : null}
          {error ? <p className="text-center text-sm text-danger">{error}</p> : null}
        </div>

        {banner ? (
          <div className="w-full max-w-md rounded-[14px] border border-danger/50 bg-danger/10 p-3 text-sm text-ink">
            <div className="flex items-start gap-2">
              {banner === "mic" ? (
                <MicOff className="mt-0.5 size-4 shrink-0 text-danger" strokeWidth={1.75} />
              ) : (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" strokeWidth={1.75} />
              )}
              <p>{banner === "mic" ? m.voice.noMicPermission : m.voice.noSpeechService}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {banner === "mic" ? (
                <Button variant="primary" onClick={() => void openAppSettings()}>
                  {m.voice.openSettings}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => {
                    setBanner(null);
                    usePocket.getState().setView("chat");
                  }}
                >
                  {m.voice.goToChat}
                </Button>
              )}
              <Button variant="ghost" onClick={() => setBanner(null)}>
                {m.voice.dismiss}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!active ? (
            <Button variant="primary" className="min-w-36" onClick={start}>
              <Mic className="size-4" strokeWidth={2} />
              {m.voice.start}
            </Button>
          ) : (
            <Button variant="danger" className="min-w-36" onClick={stopAll}>
              <Square className="size-4" strokeWidth={2} />
              {m.voice.stop}
            </Button>
          )}
          {active && phase === "speaking" ? (
            <Button
              variant="quiet"
              onClick={() => {
                stopSpeaking();
                if (loopRef.current) {
                  setPhaseSafe("idle");
                  queueMicrotask(() => void listenLoop());
                }
              }}
            >
              <MicOff className="size-4" strokeWidth={1.75} />
              {m.chat.stop}
            </Button>
          ) : null}
        </div>

        {!speechSupported() && !banner ? <p className="max-w-sm text-center text-xs text-faint">{m.voice.unsupported}</p> : null}
      </div>
    </section>
  );
}
