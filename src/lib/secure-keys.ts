import { PockettoNative, isAndroidNative } from "@/lib/pocketto-native";
import { PROVIDER_IDS } from "@/lib/providers";
import type { AiProviderId, ProvidersState } from "@/lib/types";

export const POCKET_STORAGE_KEY = "pocketto";
export const KEYS_SESSION_STORAGE_KEY = "pocketto-api-keys";
export const KEYS_SESSION_FLAG_KEY = "pocketto-api-keys-session";

export type ApiKeyMap = Record<AiProviderId, string>;
export type KeyStorageMode = "android-keystore" | "web-local" | "web-session";

export type NativeSecureKeyBridge = {
  isSecureKeyStoreAvailable(): Promise<{ available: boolean }>;
  loadSecureKeys(): Promise<{ keys: Record<string, string> }>;
  saveSecureKeys(options: { keys: Record<string, string> }): Promise<void>;
  clearSecureKeys(): Promise<void>;
};

export type SecureKeysTestEnv = {
  isAndroid: boolean;
  localStorage: Storage;
  sessionStorage: Storage;
  native?: NativeSecureKeyBridge;
};

const MAX_KEY_LENGTH = 400;

let testEnv: SecureKeysTestEnv | null = null;
let bootLegacyKeys: ApiKeyMap | null = null;

export function configureSecureKeysForTests(env: SecureKeysTestEnv | null) {
  testEnv = env;
  bootLegacyKeys = null;
}

function localStore(): Storage | null {
  if (testEnv) return testEnv.localStorage;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function sessionStore(): Storage | null {
  if (testEnv) return testEnv.sessionStorage;
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

function androidNative(): boolean {
  if (testEnv) return testEnv.isAndroid;
  return isAndroidNative();
}

function nativeBridge(): NativeSecureKeyBridge {
  if (testEnv?.native) return testEnv.native;
  return PockettoNative;
}

export function emptyApiKeys(): ApiKeyMap {
  return { xai: "", openai: "", gemini: "", anthropic: "", custom: "" };
}

export function normalizeApiKeys(value: unknown): ApiKeyMap {
  const next = emptyApiKeys();
  const row = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  for (const id of PROVIDER_IDS) {
    const raw = row[id];
    next[id] = typeof raw === "string" ? raw.trim().slice(0, MAX_KEY_LENGTH) : "";
  }
  return next;
}

export function hasAnyApiKey(keys: ApiKeyMap): boolean {
  return PROVIDER_IDS.some((id) => Boolean(keys[id]?.trim()));
}

export function keysFromProviders(providers: ProvidersState, xaiApiKey = ""): ApiKeyMap {
  const next = emptyApiKeys();
  for (const id of PROVIDER_IDS) {
    next[id] = (providers[id]?.apiKey ?? "").trim().slice(0, MAX_KEY_LENGTH);
  }
  if (xaiApiKey.trim() && !next.xai) next.xai = xaiApiKey.trim().slice(0, 200);
  return next;
}

export function applyKeysToProviders(providers: ProvidersState, keys: ApiKeyMap): ProvidersState {
  const next = { ...providers };
  for (const id of PROVIDER_IDS) {
    const current = next[id];
    next[id] = { ...current, apiKey: keys[id] ?? "" };
  }
  return next;
}

function parsePersistBlob(raw: string | null): { root: Record<string, unknown>; state: Record<string, unknown> } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const root = parsed as Record<string, unknown>;
    const state =
      root.state && typeof root.state === "object" && !Array.isArray(root.state)
        ? (root.state as Record<string, unknown>)
        : root;
    return { root, state };
  } catch {
    return null;
  }
}

export function extractApiKeysFromPersistedPocket(raw: string | null): ApiKeyMap {
  const parsed = parsePersistBlob(raw);
  if (!parsed) return emptyApiKeys();
  const providers = parsed.state.providers;
  const keys = normalizeApiKeys(
    providers && typeof providers === "object" && !Array.isArray(providers)
      ? Object.fromEntries(
          PROVIDER_IDS.map((id) => {
            const row = (providers as Record<string, unknown>)[id];
            const apiKey =
              row && typeof row === "object" && !Array.isArray(row) ? (row as Record<string, unknown>).apiKey : "";
            return [id, apiKey];
          }),
        )
      : {},
  );
  if (!keys.xai && typeof parsed.state.xaiApiKey === "string") {
    keys.xai = parsed.state.xaiApiKey.trim().slice(0, 200);
  }
  return keys;
}

export function stripApiKeysFromPersistedPocket(raw: string): string {
  const parsed = parsePersistBlob(raw);
  if (!parsed) return raw;
  const providersIn = parsed.state.providers;
  const providers: Record<string, unknown> = {};
  if (providersIn && typeof providersIn === "object" && !Array.isArray(providersIn)) {
    for (const [id, value] of Object.entries(providersIn as Record<string, unknown>)) {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        providers[id] = { ...(value as Record<string, unknown>), apiKey: "" };
      } else {
        providers[id] = value;
      }
    }
  }
  const state = { ...parsed.state, xaiApiKey: "", providers };
  if (parsed.root.state && typeof parsed.root.state === "object") {
    return JSON.stringify({ ...parsed.root, state });
  }
  return JSON.stringify(state);
}

function readSessionFlag(): boolean {
  const store = localStore();
  if (!store) return false;
  try {
    return store.getItem(KEYS_SESSION_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSessionFlag(enabled: boolean) {
  const store = localStore();
  if (!store) return;
  try {
    if (enabled) store.setItem(KEYS_SESSION_FLAG_KEY, "1");
    else store.removeItem(KEYS_SESSION_FLAG_KEY);
  } catch {
    /* private mode */
  }
}

export function isWebSessionOnly(): boolean {
  return !androidNative() && readSessionFlag();
}

export function getKeyStorageMode(): KeyStorageMode {
  if (androidNative()) return "android-keystore";
  return isWebSessionOnly() ? "web-session" : "web-local";
}

export function snapshotLegacyLocalStorageKeys() {
  const store = localStore();
  if (!store) {
    bootLegacyKeys = emptyApiKeys();
    return bootLegacyKeys;
  }
  try {
    bootLegacyKeys = extractApiKeysFromPersistedPocket(store.getItem(POCKET_STORAGE_KEY));
  } catch {
    bootLegacyKeys = emptyApiKeys();
  }
  return bootLegacyKeys;
}

function wipeLocalStorageKeys() {
  const store = localStore();
  if (!store) return;
  try {
    const raw = store.getItem(POCKET_STORAGE_KEY);
    if (!raw) return;
    store.setItem(POCKET_STORAGE_KEY, stripApiKeysFromPersistedPocket(raw));
  } catch {
    /* quota or private mode */
  }
}

function readSessionKeys(): ApiKeyMap {
  const store = sessionStore();
  if (!store) return emptyApiKeys();
  try {
    const raw = store.getItem(KEYS_SESSION_STORAGE_KEY);
    return raw ? normalizeApiKeys(JSON.parse(raw) as unknown) : emptyApiKeys();
  } catch {
    return emptyApiKeys();
  }
}

function writeSessionKeys(keys: ApiKeyMap) {
  const store = sessionStore();
  if (!store) return;
  try {
    store.setItem(KEYS_SESSION_STORAGE_KEY, JSON.stringify(normalizeApiKeys(keys)));
  } catch {
    /* quota */
  }
}

function clearSessionKeys() {
  const store = sessionStore();
  if (!store) return;
  try {
    store.removeItem(KEYS_SESSION_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export async function isSecureKeyStoreAvailable(): Promise<boolean> {
  if (getKeyStorageMode() !== "android-keystore") return true;
  try {
    const result = await nativeBridge().isSecureKeyStoreAvailable();
    return Boolean(result.available);
  } catch {
    return false;
  }
}

export async function loadSecureKeys(): Promise<ApiKeyMap> {
  const mode = getKeyStorageMode();
  switch (mode) {
    case "android-keystore": {
      try {
        const result = await nativeBridge().loadSecureKeys();
        return normalizeApiKeys(result.keys);
      } catch {
        return emptyApiKeys();
      }
    }
    case "web-session":
      return readSessionKeys();
    case "web-local": {
      const store = localStore();
      if (!store) return emptyApiKeys();
      try {
        return extractApiKeysFromPersistedPocket(store.getItem(POCKET_STORAGE_KEY));
      } catch {
        return emptyApiKeys();
      }
    }
    default: {
      const exhaustive: never = mode;
      return exhaustive;
    }
  }
}

export async function saveSecureKeys(keys: ApiKeyMap): Promise<void> {
  const next = normalizeApiKeys(keys);
  const mode = getKeyStorageMode();
  switch (mode) {
    case "android-keystore":
      await nativeBridge().saveSecureKeys({ keys: next });
      wipeLocalStorageKeys();
      return;
    case "web-session":
      writeSessionKeys(next);
      wipeLocalStorageKeys();
      return;
    case "web-local":
      return;
    default: {
      const exhaustive: never = mode;
      return exhaustive;
    }
  }
}

export async function clearSecureKeys(): Promise<void> {
  const mode = getKeyStorageMode();
  switch (mode) {
    case "android-keystore":
      try {
        await nativeBridge().clearSecureKeys();
      } catch {
        /* vault may already be empty */
      }
      wipeLocalStorageKeys();
      return;
    case "web-session":
      clearSessionKeys();
      wipeLocalStorageKeys();
      return;
    case "web-local":
      wipeLocalStorageKeys();
      return;
    default: {
      const exhaustive: never = mode;
      return exhaustive;
    }
  }
}

export function setWebSessionOnly(enabled: boolean) {
  if (androidNative()) return;
  const local = localStore();
  const current = local ? extractApiKeysFromPersistedPocket(local.getItem(POCKET_STORAGE_KEY)) : emptyApiKeys();
  if (enabled) {
    const existing = readSessionKeys();
    writeSessionKeys(hasAnyApiKey(existing) ? existing : current);
    writeSessionFlag(true);
    wipeLocalStorageKeys();
    return;
  }
  const sessionKeys = readSessionKeys();
  writeSessionFlag(false);
  if (local && hasAnyApiKey(sessionKeys)) {
    try {
      const raw = local.getItem(POCKET_STORAGE_KEY);
      const parsed = parsePersistBlob(raw);
      if (parsed) {
        const providersIn =
          parsed.state.providers && typeof parsed.state.providers === "object" && !Array.isArray(parsed.state.providers)
            ? (parsed.state.providers as Record<string, unknown>)
            : {};
        const providers: Record<string, unknown> = { ...providersIn };
        for (const id of PROVIDER_IDS) {
          const row =
            providers[id] && typeof providers[id] === "object" && !Array.isArray(providers[id])
              ? (providers[id] as Record<string, unknown>)
              : { id, apiKey: "", model: "" };
          providers[id] = { ...row, apiKey: sessionKeys[id] };
        }
        const state = { ...parsed.state, xaiApiKey: sessionKeys.xai, providers };
        local.setItem(
          POCKET_STORAGE_KEY,
          parsed.root.state ? JSON.stringify({ ...parsed.root, state }) : JSON.stringify(state),
        );
      }
    } catch {
      /* ignore */
    }
  }
  clearSessionKeys();
}

export async function migrateAndroidKeysFromLocalStorage(): Promise<{ migrated: boolean; keys: ApiKeyMap }> {
  if (getKeyStorageMode() !== "android-keystore") {
    return { migrated: false, keys: await loadSecureKeys() };
  }
  const store = localStore();
  let leftover = emptyApiKeys();
  try {
    leftover = extractApiKeysFromPersistedPocket(store?.getItem(POCKET_STORAGE_KEY) ?? null);
  } catch {
    leftover = emptyApiKeys();
  }
  if (!hasAnyApiKey(leftover) && bootLegacyKeys && hasAnyApiKey(bootLegacyKeys)) {
    leftover = bootLegacyKeys;
  }
  const vault = await loadSecureKeys();
  if (!hasAnyApiKey(leftover)) {
    wipeLocalStorageKeys();
    bootLegacyKeys = emptyApiKeys();
    return { migrated: false, keys: vault };
  }
  const merged = emptyApiKeys();
  for (const id of PROVIDER_IDS) {
    merged[id] = vault[id] || leftover[id];
  }
  try {
    await nativeBridge().saveSecureKeys({ keys: merged });
  } catch {
    return { migrated: false, keys: hasAnyApiKey(vault) ? vault : leftover };
  }
  wipeLocalStorageKeys();
  bootLegacyKeys = emptyApiKeys();
  return { migrated: true, keys: merged };
}

export function shouldStripPersistedApiKeys(): boolean {
  const mode = getKeyStorageMode();
  return mode === "android-keystore" || mode === "web-session";
}
