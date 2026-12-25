export type VoiceErrorCode =
  | "PERMISSION_DENIED"
  | "NO_SPEECH_SERVICE"
  | "NO_MATCH"
  | "NETWORK_ERROR"
  | "CANCELLED"
  | "UNKNOWN";

export type VoiceErrorKind = "mic" | "speech" | "other";

const ANDROID_PERMISSION = 9;

export function mapVoiceError(error: unknown): VoiceErrorCode {
  if (typeof error === "number") {
    if (error === ANDROID_PERMISSION) return "PERMISSION_DENIED";
    if (error === 7) return "NO_MATCH";
    if (error === 2 || error === 1) return "NETWORK_ERROR";
    return "UNKNOWN";
  }
  const raw =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : error instanceof Error
          ? error.message
          : "";
  const value = raw.trim();
  const lower = value.toLowerCase();
  if (
    value === "PERMISSION_DENIED" ||
    lower === "not-allowed" ||
    lower.includes("permission")
  ) {
    return "PERMISSION_DENIED";
  }
  if (
    value === "NO_SPEECH_SERVICE" ||
    lower === "unsupported" ||
    lower === "service-not-allowed" ||
    lower.includes("speech service")
  ) {
    return "NO_SPEECH_SERVICE";
  }
  if (value === "NO_MATCH" || lower === "no-speech" || lower === "no-match") return "NO_MATCH";
  if (value === "NETWORK_ERROR" || lower === "network" || lower.includes("network")) return "NETWORK_ERROR";
  if (value === "CANCELLED" || lower === "aborted" || lower === "canceled" || lower === "cancelled") {
    return "CANCELLED";
  }
  return "UNKNOWN";
}

export function voiceErrorKind(code: VoiceErrorCode | string): VoiceErrorKind {
  const mapped = mapVoiceError(code);
  if (mapped === "PERMISSION_DENIED") return "mic";
  if (mapped === "NO_SPEECH_SERVICE") return "speech";
  return "other";
}

export function shouldRestartContinuousListen(error: unknown): boolean {
  return mapVoiceError(error) === "NO_MATCH";
}
