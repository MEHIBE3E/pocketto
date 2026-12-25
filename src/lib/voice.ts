import { isAndroidNative, PockettoNative } from "@/lib/pocketto-native";
import type { VoicePrefs } from "@/lib/types";
import { mapVoiceError, shouldRestartContinuousListen } from "@/lib/voice-errors";

export const DEFAULT_VOICE_PREFS: VoicePrefs = {
  handsFree: false,
  wakeEnabled: false,
  ttsVoiceURI: "",
  speechRate: 1,
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function SpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return host.SpeechRecognition || host.webkitSpeechRecognition || null;
}

export function speechSupported(): boolean {
  if (isAndroidNative()) return true;
  return Boolean(SpeechRecognitionCtor());
}

export async function nativeSpeechAvailable(): Promise<boolean> {
  if (!isAndroidNative()) return speechSupported();
  try {
    const result = await PockettoNative.speechAvailable();
    return Boolean(result.available);
  } catch {
    return false;
  }
}

export async function openAppSettings(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await PockettoNative.openAppSettings();
  } catch {
    /* settings screen is optional */
  }
}

export function ttsSupported(): boolean {
  return typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined";
}

export function listTtsVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported()) return [];
  return window.speechSynthesis.getVoices();
}

export function speak(text: string, prefs: VoicePrefs, locale: string): Promise<void> {
  if (!ttsSupported() || !text.trim()) return Promise.resolve();
  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = Math.min(1.6, Math.max(0.6, prefs.speechRate || 1));
    utter.lang = locale === "cs" ? "cs-CZ" : "en-US";
    const voices = listTtsVoices();
    const preferred = prefs.ttsVoiceURI ? voices.find((voice) => voice.voiceURI === prefs.ttsVoiceURI) : null;
    const fallback =
      preferred ||
      voices.find((voice) => voice.lang.toLowerCase().startsWith(locale === "cs" ? "cs" : "en")) ||
      voices[0];
    if (fallback) utter.voice = fallback;
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}

export type ListenHandle = {
  stop: () => void;
};

function listenOnceNative(locale: string, onText: (text: string) => void, onError?: (error: string) => void): ListenHandle {
  let stopped = false;
  const lang = locale === "cs" ? "cs-CZ" : "en-US";
  void (async () => {
    try {
      const result = await PockettoNative.startSpeech({ locale: lang });
      if (stopped) return;
      const text = result.text?.trim() ?? "";
      if (text) onText(text);
      else onError?.("NO_MATCH");
    } catch (error) {
      if (stopped) return;
      const code =
        error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code ?? "")
          : error instanceof Error
            ? error.message
            : "UNKNOWN";
      onError?.(mapVoiceError(code));
    }
  })();
  return {
    stop: () => {
      stopped = true;
      void PockettoNative.stopSpeech();
    },
  };
}

export function listenOnce(locale: string, onText: (text: string) => void, onError?: (error: string) => void): ListenHandle {
  if (isAndroidNative()) return listenOnceNative(locale, onText, onError);
  const Ctor = SpeechRecognitionCtor();
  if (!Ctor) {
    onError?.("unsupported");
    return { stop: () => {} };
  }
  const recognition = new Ctor();
  recognition.lang = locale === "cs" ? "cs-CZ" : "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0]?.transcript ?? "")
      .join(" ")
      .trim();
    if (transcript) onText(transcript);
  };
  recognition.onerror = (event) => onError?.(mapVoiceError(event.error || "error"));
  recognition.onend = () => {};
  try {
    recognition.start();
  } catch (error) {
    onError?.(error instanceof Error ? error.message : "start-failed");
  }
  return {
    stop: () => {
      try {
        recognition.abort();
      } catch {
        /* already stopped */
      }
    },
  };
}

export function listenContinuous(
  locale: string,
  onText: (text: string, isFinal: boolean) => void,
  onError?: (error: string) => void,
): ListenHandle {
  if (isAndroidNative()) {
    let stopped = false;
    let handle: ListenHandle | null = null;
    const start = () => {
      if (stopped) return;
      handle = listenOnceNative(
        locale,
        (text) => {
          onText(text, true);
          if (!stopped) start();
        },
        (error) => {
          if (stopped) return;
          if (shouldRestartContinuousListen(error)) {
            start();
            return;
          }
          onError?.(error);
        },
      );
    };
    start();
    return {
      stop: () => {
        stopped = true;
        handle?.stop();
      },
    };
  }
  const Ctor = SpeechRecognitionCtor();
  if (!Ctor) {
    onError?.("unsupported");
    return { stop: () => {} };
  }
  let stopped = false;
  const recognition = new Ctor();
  recognition.lang = locale === "cs" ? "cs-CZ" : "en-US";
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.onresult = (event) => {
    const results = Array.from(event.results);
    const last = results[results.length - 1];
    const transcript = last?.[0]?.transcript?.trim() ?? "";
    if (!transcript) return;
    const isFinal = Boolean((last as { isFinal?: boolean } | undefined)?.isFinal ?? true);
    onText(transcript, isFinal);
  };
  recognition.onerror = (event) => {
    if (!stopped) onError?.(mapVoiceError(event.error || "error"));
  };
  recognition.onend = () => {
    if (stopped) return;
    try {
      recognition.start();
    } catch {
      /* restart failed */
    }
  };
  try {
    recognition.start();
  } catch (error) {
    onError?.(error instanceof Error ? error.message : "start-failed");
  }
  return {
    stop: () => {
      stopped = true;
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
    },
  };
}

const WAKE_EN = /\bhey\s+pocketto\b/i;
const WAKE_CS = /\b(ahoj|nazdar)\s+pocketto\b/i;

export function matchesWake(transcript: string, locale: string): boolean {
  return locale === "cs" ? WAKE_CS.test(transcript) || WAKE_EN.test(transcript) : WAKE_EN.test(transcript);
}

/**
 * Wake listening is only active while the voice screen is open (no always-on
 * background wake without a paid OS-level assistant or hotword SDK).
 */
export function startWakeListen(locale: string, onWake: () => void): ListenHandle {
  return listenContinuous(locale, (text, isFinal) => {
    if (isFinal && matchesWake(text, locale)) onWake();
  });
}
