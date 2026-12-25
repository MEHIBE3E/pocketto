import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_SHARE_BYTES,
  parseNoteAttachments,
  persistableNoteAttachments,
  sanitizeNoteAttachments,
  shareSizeAllowed,
} from "./note-attachments.ts";
import type { PocketAttachment } from "./types.ts";

const image: PocketAttachment = {
  id: "a1",
  kind: "image",
  name: "photo.jpg",
  mime: "image/jpeg",
  size: 240_000,
  uri: "file:///data/user/0/app.pocketto/files/attachments/a1.jpg",
  dataUrl: "data:image/jpeg;base64,AAAA",
};

describe("shareSizeAllowed", () => {
  it("accepts files up to 10 MB and rejects larger ones", () => {
    assert.equal(MAX_SHARE_BYTES, 10 * 1024 * 1024);
    assert.equal(shareSizeAllowed(MAX_SHARE_BYTES), true);
    assert.equal(shareSizeAllowed(MAX_SHARE_BYTES + 1), false);
    assert.equal(shareSizeAllowed(-1), false);
  });
});

describe("sanitizeNoteAttachments", () => {
  it("keeps metadata and drops oversized inline data URLs", () => {
    const huge = `data:image/jpeg;base64,${"A".repeat(6_000_000)}`;
    const cleaned = sanitizeNoteAttachments([
      image,
      { ...image, id: "a2", uri: undefined, dataUrl: huge, size: 6_000_000 },
    ]);
    assert.equal(cleaned[0]?.uri, image.uri);
    assert.equal(cleaned[0]?.dataUrl, undefined);
    assert.equal(cleaned[1]?.dataUrl, undefined);
    assert.equal(cleaned[1]?.name, "photo.jpg");
  });
});

describe("persistableNoteAttachments", () => {
  it("never writes large binary data URLs into persisted notes", () => {
    const persisted = persistableNoteAttachments([image]);
    assert.equal(persisted?.[0]?.uri, image.uri);
    assert.equal(persisted?.[0]?.dataUrl, undefined);
  });
});

describe("parseNoteAttachments", () => {
  it("keeps note attachment metadata and strips bulky data URLs for backups", () => {
    const parsed = parseNoteAttachments([
      {
        id: "a1",
        kind: "pdf",
        name: "faktura-prosinec.pdf",
        mime: "application/pdf",
        size: 1200,
        uri: "file:///attachments/a1.pdf",
        dataUrl: `data:application/pdf;base64,${"B".repeat(1000)}`,
      },
    ]);
    assert.equal(parsed?.[0]?.name, "faktura-prosinec.pdf");
    assert.equal(parsed?.[0]?.uri, "file:///attachments/a1.pdf");
    assert.equal(parsed?.[0]?.dataUrl, undefined);
  });
});
