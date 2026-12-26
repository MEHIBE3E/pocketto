import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  KEYS_SESSION_STORAGE_KEY,
  POCKET_STORAGE_KEY,
  configureSecureKeysForTests,
  extractApiKeysFromPersistedPocket,
  getKeyStorageMode,
  loadSecureKeys,
  migrateAndroidKeysFromLocalStorage,
  saveSecureKeys,
  setWebSessionOnly,
  stripApiKeysFromPersistedPocket,
  type ApiKeyMap,
} from "./secure-keys.ts";

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
}

function persistedPocket(keys: Partial<ApiKeyMap>, extra: Record<string, unknown> = {}) {
  return JSON.stringify({
    state: {
      locale: "en",
      xaiApiKey: keys.xai ?? "",
      providers: {
        xai: { id: "xai", apiKey: keys.xai ?? "", model: "grok-4.7" },
        openai: { id: "openai", apiKey: keys.openai ?? "", model: "gpt-4.1-mini" },
        gemini: { id: "gemini", apiKey: keys.gemini ?? "", model: "gemini-3.5-flash-lite" },
        anthropic: { id: "anthropic", apiKey: keys.anthropic ?? "", model: "claude-sonnet-4-5" },
        custom: { id: "custom", apiKey: keys.custom ?? "", model: "llama3.2" },
      },
      ...extra,
    },
    version: 0,
  });
}

afterEach(() => {
  configureSecureKeysForTests(null);
});

describe("extract and strip persisted API keys", () => {
  it("reads leftover 1.3 keys from the pocketto persist blob", () => {
    const keys = extractApiKeysFromPersistedPocket(
      persistedPocket({ xai: "xai-from-13", gemini: "gem-from-13" }),
    );
    assert.equal(keys.xai, "xai-from-13");
    assert.equal(keys.gemini, "gem-from-13");
    assert.equal(keys.openai, "");
  });

  it("clears apiKey fields in the persist blob and leaves the rest", () => {
    const stripped = stripApiKeysFromPersistedPocket(
      persistedPocket({ xai: "keep-me-not", openai: "also-not" }, { locale: "cs" }),
    );
    const parsed = JSON.parse(stripped) as { state: { locale: string; xaiApiKey: string; providers: { xai: { apiKey: string } } } };
    assert.equal(parsed.state.locale, "cs");
    assert.equal(parsed.state.xaiApiKey, "");
    assert.equal(parsed.state.providers.xai.apiKey, "");
    assert.equal(stripped.includes("keep-me-not"), false);
  });
});

describe("Android Keystore migration from 1.3 localStorage", () => {
  it("moves leftover keys into the Android vault and wipes them from localStorage", async () => {
    const localStorage = new MemoryStorage();
    const sessionStorage = new MemoryStorage();
    const vault = new Map<string, string>();
    localStorage.setItem(POCKET_STORAGE_KEY, persistedPocket({ xai: "android-xai", openai: "android-oai" }));

    configureSecureKeysForTests({
      isAndroid: true,
      localStorage,
      sessionStorage,
      native: {
        async isSecureKeyStoreAvailable() {
          return { available: true };
        },
        async loadSecureKeys() {
          return { keys: Object.fromEntries(vault) };
        },
        async saveSecureKeys({ keys }) {
          vault.clear();
          for (const [id, value] of Object.entries(keys)) vault.set(id, value);
        },
        async clearSecureKeys() {
          vault.clear();
        },
      },
    });

    const result = await migrateAndroidKeysFromLocalStorage();
    assert.equal(result.migrated, true);
    assert.equal(result.keys.xai, "android-xai");
    assert.equal(vault.get("xai"), "android-xai");
    assert.equal(vault.get("openai"), "android-oai");

    const leftover = extractApiKeysFromPersistedPocket(localStorage.getItem(POCKET_STORAGE_KEY));
    assert.equal(leftover.xai, "");
    assert.equal(leftover.openai, "");
    assert.equal(localStorage.getItem(POCKET_STORAGE_KEY)?.includes("android-xai"), false);

    const loaded = await loadSecureKeys();
    assert.equal(loaded.xai, "android-xai");
    assert.equal(getKeyStorageMode(), "android-keystore");
  });

  it("does not migrate twice after localStorage is already empty", async () => {
    const localStorage = new MemoryStorage();
    const vault = new Map<string, string>([["xai", "already-in-keystore"]]);
    localStorage.setItem(POCKET_STORAGE_KEY, persistedPocket({}));

    configureSecureKeysForTests({
      isAndroid: true,
      localStorage,
      sessionStorage: new MemoryStorage(),
      native: {
        async isSecureKeyStoreAvailable() {
          return { available: true };
        },
        async loadSecureKeys() {
          return { keys: Object.fromEntries(vault) };
        },
        async saveSecureKeys({ keys }) {
          vault.clear();
          for (const [id, value] of Object.entries(keys)) vault.set(id, value);
        },
        async clearSecureKeys() {
          vault.clear();
        },
      },
    });

    const result = await migrateAndroidKeysFromLocalStorage();
    assert.equal(result.migrated, false);
    assert.equal(vault.get("xai"), "already-in-keystore");
  });
});

describe("web session vs local key storage", () => {
  it("defaults to web-local and stores keys in localStorage persist data", async () => {
    const localStorage = new MemoryStorage();
    const sessionStorage = new MemoryStorage();
    localStorage.setItem(POCKET_STORAGE_KEY, persistedPocket({ xai: "web-local-key" }));
    configureSecureKeysForTests({
      isAndroid: false,
      localStorage,
      sessionStorage,
    });

    assert.equal(getKeyStorageMode(), "web-local");
    const loaded = await loadSecureKeys();
    assert.equal(loaded.xai, "web-local-key");
    assert.equal(sessionStorage.getItem(KEYS_SESSION_STORAGE_KEY), null);
  });

  it("uses sessionStorage when the session-only flag is on", async () => {
    const localStorage = new MemoryStorage();
    const sessionStorage = new MemoryStorage();
    localStorage.setItem(POCKET_STORAGE_KEY, persistedPocket({ xai: "should-not-stay" }));
    configureSecureKeysForTests({
      isAndroid: false,
      localStorage,
      sessionStorage,
    });

    setWebSessionOnly(true);
    assert.equal(getKeyStorageMode(), "web-session");
    await saveSecureKeys({
      xai: "session-only-key",
      openai: "",
      gemini: "",
      anthropic: "",
      custom: "",
    });

    const loaded = await loadSecureKeys();
    assert.equal(loaded.xai, "session-only-key");
    assert.equal(sessionStorage.getItem(KEYS_SESSION_STORAGE_KEY)?.includes("session-only-key"), true);
    const persisted = extractApiKeysFromPersistedPocket(localStorage.getItem(POCKET_STORAGE_KEY));
    assert.equal(persisted.xai, "");
    assert.equal(localStorage.getItem(POCKET_STORAGE_KEY)?.includes("should-not-stay"), false);
    assert.equal(localStorage.getItem(POCKET_STORAGE_KEY)?.includes("session-only-key"), false);
  });
});
