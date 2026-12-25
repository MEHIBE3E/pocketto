import type { AttachmentKind, Note, PocketAttachment } from "@/lib/types";

export const MAX_SHARE_BYTES = 10 * 1024 * 1024;
export const MAX_INLINE_DATA_URL_CHARS = 100_000;

const KINDS = new Set<AttachmentKind>(["image", "pdf", "text", "file"]);

export function shareSizeAllowed(size: number): boolean {
  return Number.isFinite(size) && size >= 0 && size <= MAX_SHARE_BYTES;
}

export function formatAttachmentSize(size: number): string {
  if (!Number.isFinite(size) || size < 0) return "0 B";
  if (size < 1024) return `${Math.round(size)} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function asKind(value: unknown): AttachmentKind {
  return typeof value === "string" && KINDS.has(value as AttachmentKind) ? (value as AttachmentKind) : "file";
}

function cleanAttachment(raw: unknown, keepSmallDataUrl: boolean): PocketAttachment | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const name = typeof row.name === "string" && row.name.trim() ? row.name.trim().slice(0, 120) : "file";
  const mime = typeof row.mime === "string" && row.mime.trim() ? row.mime.trim().slice(0, 120) : "application/octet-stream";
  const size = typeof row.size === "number" && Number.isFinite(row.size) ? Math.max(0, row.size) : 0;
  const attachment: PocketAttachment = {
    id: typeof row.id === "string" && row.id.trim() ? row.id.trim().slice(0, 80) : `att-${name}`,
    kind: asKind(row.kind),
    name,
    mime,
    size,
  };
  if (typeof row.uri === "string" && row.uri.trim()) attachment.uri = row.uri.trim();
  if (typeof row.textExtract === "string" && row.textExtract.trim()) {
    attachment.textExtract = row.textExtract.slice(0, 24_000);
  }
  const dataUrl = typeof row.dataUrl === "string" ? row.dataUrl : "";
  if (keepSmallDataUrl && dataUrl && dataUrl.length <= MAX_INLINE_DATA_URL_CHARS && !attachment.uri) {
    attachment.dataUrl = dataUrl;
  }
  return attachment;
}

export function sanitizeNoteAttachments(value: unknown): PocketAttachment[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => cleanAttachment(item, false)).filter((item): item is PocketAttachment => Boolean(item));
}

export function parseNoteAttachments(value: unknown): PocketAttachment[] | undefined {
  const cleaned = sanitizeNoteAttachments(value);
  return cleaned.length ? cleaned : undefined;
}

export function persistableNoteAttachments(attachments: PocketAttachment[] | undefined): PocketAttachment[] | undefined {
  if (!attachments?.length) return undefined;
  return attachments.map((item) => {
    const next: PocketAttachment = {
      id: item.id,
      kind: item.kind,
      name: item.name,
      mime: item.mime,
      size: item.size,
    };
    if (item.uri) next.uri = item.uri;
    if (item.textExtract) next.textExtract = item.textExtract;
    if (!item.uri && item.dataUrl && item.dataUrl.length <= MAX_INLINE_DATA_URL_CHARS) {
      next.dataUrl = item.dataUrl;
    }
    return next;
  });
}

export function persistableNotes(notes: Note[]): Note[] {
  return notes.map((note) => ({
    ...note,
    attachments: persistableNoteAttachments(note.attachments),
  }));
}
