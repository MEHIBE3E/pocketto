import type { AttachmentKind, ChatAttachment } from "@/lib/types";

const MAX_IMAGE_BYTES = 4_000_000;
const MAX_TEXT_CHARS = 24_000;

function kindFromMime(mime: string, name: string): AttachmentKind {
  const lower = `${mime} ${name}`.toLowerCase();
  if (lower.includes("image") || /\.(png|jpe?g|gif|webp|heic)$/i.test(name)) return "image";
  if (lower.includes("pdf") || name.toLowerCase().endsWith(".pdf")) return "pdf";
  if (lower.includes("text") || /\.(txt|md|csv|json|log)$/i.test(name)) return "text";
  return "file";
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read-failed"));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read-failed"));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsText(file);
  });
}

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  // Use the bundled worker from the package when available.
  try {
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  } catch {
    /* worker optional in some bundlers */
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const parts: string[] = [];
  const pages = Math.min(doc.numPages, 20);
  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? String(item.str) : ""))
      .filter(Boolean)
      .join(" ");
    if (text.trim()) parts.push(text.trim());
  }
  return parts.join("\n\n").slice(0, MAX_TEXT_CHARS);
}

export async function fileToAttachment(file: File): Promise<ChatAttachment> {
  const mime = file.type || "application/octet-stream";
  const kind = kindFromMime(mime, file.name);
  const base: ChatAttachment = {
    id: crypto.randomUUID(),
    kind,
    name: file.name.slice(0, 120) || "file",
    mime,
    size: file.size,
  };

  if (kind === "image") {
    if (file.size > MAX_IMAGE_BYTES) throw new Error("image-too-large");
    const dataUrl = await readAsDataUrl(file);
    return { ...base, dataUrl };
  }

  if (kind === "text") {
    const text = (await readAsText(file)).slice(0, MAX_TEXT_CHARS);
    return { ...base, textExtract: text };
  }

  if (kind === "pdf") {
    try {
      const text = await extractPdfText(file);
      return { ...base, textExtract: text || undefined };
    } catch {
      return { ...base, textExtract: undefined };
    }
  }

  // Unknown binary: try text decode, else store name only.
  try {
    const text = (await readAsText(file)).slice(0, MAX_TEXT_CHARS);
    if (text.trim()) return { ...base, kind: "text", textExtract: text };
  } catch {
    /* ignore */
  }
  return base;
}

export async function pickFiles(options?: { accept?: string; multiple?: boolean; capture?: string }): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = options?.accept ?? "image/*,application/pdf,text/plain,text/markdown,.txt,.md,.pdf";
    input.multiple = Boolean(options?.multiple);
    if (options?.capture) input.setAttribute("capture", options.capture);
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.oncancel = () => resolve([]);
    input.click();
  });
}

export async function pickFromCamera(): Promise<File | null> {
  try {
    const { Camera, CameraResultType, CameraSource } = await import("@capacitor/camera");
    const photo = await Camera.getPhoto({
      quality: 85,
      resultType: CameraResultType.Uri,
      source: CameraSource.Camera,
      correctOrientation: true,
    });
    if (!photo.webPath) return null;
    const response = await fetch(photo.webPath);
    const blob = await response.blob();
    return new File([blob], `camera-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
  } catch {
    const files = await pickFiles({ accept: "image/*", capture: "environment" });
    return files[0] ?? null;
  }
}

export async function pickFromGallery(): Promise<File | null> {
  try {
    const { Camera, CameraResultType, CameraSource } = await import("@capacitor/camera");
    const photo = await Camera.getPhoto({
      quality: 85,
      resultType: CameraResultType.Uri,
      source: CameraSource.Photos,
      correctOrientation: true,
    });
    if (!photo.webPath) return null;
    const response = await fetch(photo.webPath);
    const blob = await response.blob();
    const ext = (blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
    return new File([blob], `gallery-${Date.now()}.${ext}`, { type: blob.type || "image/jpeg" });
  } catch {
    const files = await pickFiles({ accept: "image/*" });
    return files[0] ?? null;
  }
}

export function attachmentPromptBlock(attachments: ChatAttachment[]): string {
  const blocks: string[] = [];
  for (const item of attachments) {
    if (item.kind === "image") {
      blocks.push(`[Image attached: ${item.name}]`);
      continue;
    }
    if (item.textExtract?.trim()) {
      blocks.push(`[File ${item.name}]\n${item.textExtract.trim()}`);
    } else {
      blocks.push(`[File attached without extractable text: ${item.name}]`);
    }
  }
  return blocks.join("\n\n");
}
