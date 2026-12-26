import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BACKUP_VERSION,
  buildBackup,
  inspectBackup,
  parseBackup,
  serializeBackup,
  stripBackupKeys,
  type PocketBackup,
  type PocketBackupData,
} from "./backup.ts";
import {
  BackupCryptoError,
  decryptBackup,
  encryptBackup,
  isEncryptedBackupEnvelope,
} from "./backup-crypto.ts";
import { defaultProviders } from "./providers.ts";

const PASSWORD = "pocket-secret";

function sampleData(overrides: Partial<PocketBackupData> = {}): PocketBackupData {
  const providers = defaultProviders();
  providers.xai = { ...providers.xai, apiKey: "xai-secret-key" };
  providers.openai = { ...providers.openai, apiKey: "openai-secret-key" };
  return {
    chats: [],
    activeChatId: null,
    bots: [],
    reminders: [],
    shortcuts: [],
    notes: [],
    events: [],
    apps: [],
    appData: {},
    caps: { reminders: true, notes: true, calendar: true, miniapps: true },
    view: "chat",
    pocketTab: "reminders",
    openAppId: null,
    osChoice: null,
    auto: { notify: false, morning: true },
    siriLog: [],
    briefDay: "",
    notified: [],
    locale: "en",
    theme: "system",
    accent: "coral",
    defaultBotId: null,
    xaiApiKey: "xai-secret-key",
    xaiModel: providers.xai.model,
    providers,
    activeProvider: "xai",
    voice: { handsFree: false, wakeEnabled: false, ttsVoiceURI: "", speechRate: 1 },
    onboardingDone: true,
    backupIncludeKeys: true,
    ...overrides,
  };
}

function sampleBackup(overrides: Partial<PocketBackupData> = {}): PocketBackup {
  return buildBackup(sampleData(overrides));
}

function assertNoKeys(data: PocketBackupData) {
  assert.equal(data.xaiApiKey, "");
  for (const id of Object.keys(data.providers) as Array<keyof typeof data.providers>) {
    assert.equal(data.providers[id].apiKey, "");
  }
}

describe("stripBackupKeys and unencrypted export", () => {
  it("clears every provider apiKey and xaiApiKey", () => {
    const stripped = stripBackupKeys(sampleData());
    assertNoKeys(stripped);
    assert.equal(stripped.providers.xai.model, sampleData().providers.xai.model);
  });

  it("serializeBackup never includes API keys even when backupIncludeKeys is true", () => {
    const json = serializeBackup(sampleBackup({ backupIncludeKeys: true }));
    const parsed = JSON.parse(json) as PocketBackup;
    assert.equal(parsed.version, BACKUP_VERSION);
    assertNoKeys(parsed.data);
    assert.equal(json.includes("xai-secret-key"), false);
    assert.equal(json.includes("openai-secret-key"), false);
  });
});

describe("legacy unencrypted import", () => {
  it("parses a 1.2-style backup that only has xaiApiKey", () => {
    const raw = JSON.stringify({
      version: 1,
      exportedAt: "2026-01-01T00:00:00.000Z",
      data: {
        chats: [],
        notes: [{ id: "n1", title: "Milk", body: "2l", updatedAt: 1 }],
        xaiApiKey: "legacy-xai-key",
        xaiModel: "grok-3-mini",
        locale: "cs",
      },
    });
    const data = parseBackup(raw);
    assert.equal(data.xaiApiKey, "legacy-xai-key");
    assert.equal(data.providers.xai.apiKey, "legacy-xai-key");
    assert.equal(data.notes[0]?.title, "Milk");
    assert.equal(data.locale, "cs");
    const inspected = inspectBackup(raw);
    assert.equal(inspected.status, "ready");
    if (inspected.status === "ready") {
      assert.equal(inspected.data.providers.xai.apiKey, "legacy-xai-key");
    }
  });

  it("parses a 1.3 backup with provider keys", () => {
    const raw = serializeBackup(sampleBackup());
    const withKeys = JSON.stringify(sampleBackup());
    const data = parseBackup(withKeys);
    assert.equal(data.providers.openai.apiKey, "openai-secret-key");
    assert.equal(data.backupIncludeKeys, true);
    assert.equal(JSON.parse(raw).data.providers.openai.apiKey, "");
  });
});

describe("encrypted backup envelope", () => {
  it("roundtrips with keys when includeKeys is true", async () => {
    const envelope = await encryptBackup(sampleBackup(), PASSWORD, { includeKeys: true });
    assert.equal(envelope.format, "pocketto-encrypted");
    assert.equal(envelope.version, 1);
    assert.equal(envelope.kdf, "PBKDF2-SHA256");
    assert.equal(envelope.iterations, 250000);
    assert.equal(envelope.cipher, "AES-256-GCM");
    assert.equal(envelope.includesKeys, true);
    assert.equal(typeof envelope.salt, "string");
    assert.equal(typeof envelope.iv, "string");
    assert.equal(typeof envelope.ciphertext, "string");
    assert.equal(isEncryptedBackupEnvelope(envelope), true);

    const backup = await decryptBackup(envelope, PASSWORD);
    assert.equal(backup.version, BACKUP_VERSION);
    assert.equal(backup.data.providers.xai.apiKey, "xai-secret-key");
    assert.equal(backup.data.providers.openai.apiKey, "openai-secret-key");
    assert.equal(backup.data.xaiApiKey, "xai-secret-key");
  });

  it("roundtrips without keys when includeKeys is false", async () => {
    const envelope = await encryptBackup(sampleBackup(), PASSWORD, { includeKeys: false });
    assert.equal(envelope.includesKeys, false);
    const backup = await decryptBackup(envelope, PASSWORD);
    assertNoKeys(backup.data);
    assert.equal(JSON.stringify(backup).includes("xai-secret-key"), false);
  });

  it("rejects a wrong password with WRONG_PASSWORD", async () => {
    const envelope = await encryptBackup(sampleBackup(), PASSWORD, { includeKeys: true });
    await assert.rejects(
      () => decryptBackup(envelope, "not-the-password"),
      (error: unknown) => {
        assert.ok(error instanceof BackupCryptoError);
        assert.equal(error.code, "WRONG_PASSWORD");
        assert.match(error.message, /password|heslo/i);
        return true;
      },
    );
  });

  it("rejects a damaged envelope or ciphertext with INVALID_ENVELOPE", async () => {
    assert.equal(isEncryptedBackupEnvelope({ format: "pocketto-encrypted" }), false);
    assert.equal(isEncryptedBackupEnvelope(null), false);
    await assert.rejects(
      () => decryptBackup({ format: "nope" }, PASSWORD),
      (error: unknown) => error instanceof BackupCryptoError && error.code === "INVALID_ENVELOPE",
    );

    const envelope = await encryptBackup(sampleBackup(), PASSWORD, { includeKeys: false });
    const tampered = { ...envelope, ciphertext: envelope.ciphertext.slice(0, -4) + "AAAA" };
    await assert.rejects(
      () => decryptBackup(tampered, PASSWORD),
      (error: unknown) =>
        error instanceof BackupCryptoError &&
        (error.code === "INVALID_ENVELOPE" || error.code === "WRONG_PASSWORD"),
    );
  });

  it("rejects a short password", async () => {
    await assert.rejects(
      () => encryptBackup(sampleBackup(), "123", { includeKeys: false }),
      (error: unknown) => error instanceof BackupCryptoError && error.code === "WEAK_PASSWORD",
    );
  });

  it("inspectBackup asks for a password when the file is an encrypted envelope", async () => {
    const envelope = await encryptBackup(sampleBackup(), PASSWORD, { includeKeys: true });
    const inspected = inspectBackup(JSON.stringify(envelope));
    assert.equal(inspected.status, "needs-password");
    if (inspected.status === "needs-password") {
      assert.equal(inspected.envelope.includesKeys, true);
    }
    assert.throws(() => parseBackup(JSON.stringify(envelope)), /encrypted|password/i);
  });
});
