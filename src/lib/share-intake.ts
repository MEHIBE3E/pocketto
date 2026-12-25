import { isAndroidNative, PockettoNative, type NativeShareItem } from "@/lib/pocketto-native";
import { shareSizeAllowed } from "@/lib/note-attachments";
import type { PocketAttachment } from "@/lib/types";

export type ShareIntakeResult = {
  attachments: PocketAttachment[];
  rejected: { name: string; error: string }[];
};

function asKind(value: unknown): PocketAttachment["kind"] {
  return value === "image" || value === "pdf" || value === "text" || value === "file" ? value : "file";
}

export async function consumeNativeShares(): Promise<ShareIntakeResult> {
  if (!isAndroidNative()) return { attachments: [], rejected: [] };
  let items: NativeShareItem[] = [];
  try {
    const result = await PockettoNative.consumeSharedAttachments();
    items = Array.isArray(result.items) ? result.items : [];
  } catch {
    return { attachments: [], rejected: [] };
  }

  const attachments: PocketAttachment[] = [];
  const rejected: { name: string; error: string }[] = [];
  for (const item of items) {
    const name = item.name || "file";
    if (item.error === "TOO_LARGE" || !shareSizeAllowed(item.size ?? 0)) {
      rejected.push({ name, error: "TOO_LARGE" });
      continue;
    }
    if (item.error || !item.cachePath) {
      rejected.push({ name, error: item.error || "COPY_FAILED" });
      continue;
    }
    try {
      const persisted = await PockettoNative.persistAttachment({
        cachePath: item.cachePath,
        id: item.id,
        name,
      });
      attachments.push({
        id: item.id,
        kind: asKind(item.kind),
        name,
        mime: item.mime || "application/octet-stream",
        size: persisted.size || item.size || 0,
        uri: persisted.uri,
      });
    } catch {
      rejected.push({ name, error: "COPY_FAILED" });
    }
  }
  return { attachments, rejected };
}

export async function deleteNativeAttachment(uri?: string) {
  if (!uri || !isAndroidNative()) return;
  try {
    await PockettoNative.deleteAttachment({ uri });
  } catch {
    /* file may already be gone */
  }
}

export async function openNativeAttachment(attachment: PocketAttachment) {
  if (attachment.uri && isAndroidNative()) {
    await PockettoNative.openAttachment({ uri: attachment.uri, mime: attachment.mime || "*/*" });
    return;
  }
  if (attachment.dataUrl && typeof window !== "undefined") {
    window.open(attachment.dataUrl, "_blank", "noopener,noreferrer");
  }
}

export async function hydrateAttachmentDataUrl(attachment: PocketAttachment): Promise<string | undefined> {
  if (attachment.dataUrl) return attachment.dataUrl;
  if (!attachment.uri || typeof fetch === "undefined") return undefined;
  try {
    const { nativeFileSrc } = await import("@/lib/pocketto-native");
    const response = await fetch(nativeFileSrc(attachment.uri));
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read-failed"));
      reader.onload = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}
