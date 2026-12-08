import type { Chat } from "@/lib/types";

export async function shareText(title: string, text: string): Promise<"shared" | "copied" | "failed"> {
  const payload = { title, text };
  try {
    const { Share } = await import("@capacitor/share");
    await Share.share({ title, text, dialogTitle: title });
    return "shared";
  } catch {
    /* web or plugin missing */
  }
  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share(payload);
      return "shared";
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "failed";
  }
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return "copied";
    }
  } catch {
    /* clipboard blocked */
  }
  return "failed";
}

function downloadTextFile(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function shareFile(
  filename: string,
  text: string,
  mime = "text/plain",
  title = filename,
): Promise<"shared" | "copied" | "downloaded" | "failed"> {
  try {
    const { Directory, Encoding, Filesystem } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const path = filename.replace(/[^\w.\-]+/g, "_");
    const result = await Filesystem.writeFile({
      path,
      data: text,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title,
      text: title,
      url: result.uri,
      files: result.uri ? [result.uri] : undefined,
      dialogTitle: title,
    });
    return "shared";
  } catch {
    /* web or plugin missing */
  }

  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof File !== "undefined") {
      const file = new File([text], filename, { type: mime });
      const payload = { title, files: [file], text: title } as ShareData;
      if (!navigator.canShare || navigator.canShare(payload)) {
        await navigator.share(payload);
        return "shared";
      }
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "failed";
  }

  try {
    downloadTextFile(filename, text, mime);
    return "downloaded";
  } catch {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return "copied";
      }
    } catch {
      /* ignore */
    }
  }
  return "failed";
}

export function chatToMarkdown(chat: Chat, speaker: string): string {
  const title = chat.title.trim() || speaker;
  const lines = [`# ${title}`, "", `_${speaker}_`, ""];
  for (const message of chat.messages) {
    const who = message.role === "user" ? "You" : speaker;
    const bits = [message.content.trim()];
    for (const attachment of message.attachments ?? []) {
      bits.push(`*[${attachment.kind}: ${attachment.name}]*`);
      if (attachment.textExtract?.trim()) bits.push(attachment.textExtract.trim());
    }
    const body = bits.filter(Boolean).join("\n\n") || "…";
    lines.push(`## ${who}`, "", body, "");
  }
  return lines.join("\n").trim() + "\n";
}
