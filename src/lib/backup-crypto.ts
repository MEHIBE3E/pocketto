import { BACKUP_VERSION, parseBackup, stripBackupKeys, type PocketBackup } from "@/lib/backup";

export const ENCRYPTED_BACKUP_FORMAT = "pocketto-encrypted";
export const ENCRYPTED_BACKUP_VERSION = 1;
export const BACKUP_KDF = "PBKDF2-SHA256";
export const BACKUP_KDF_ITERATIONS = 250_000;
export const BACKUP_CIPHER = "AES-256-GCM";
export const BACKUP_SALT_BYTES = 16;
export const BACKUP_IV_BYTES = 12;
export const MIN_BACKUP_PASSWORD_LENGTH = 6;

export type EncryptedBackupEnvelope = {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  version: typeof ENCRYPTED_BACKUP_VERSION;
  kdf: typeof BACKUP_KDF;
  iterations: typeof BACKUP_KDF_ITERATIONS;
  cipher: typeof BACKUP_CIPHER;
  salt: string;
  iv: string;
  ciphertext: string;
  includesKeys: boolean;
  exportedAt: string;
};

export type BackupCryptoErrorCode = "WRONG_PASSWORD" | "INVALID_ENVELOPE" | "WEAK_PASSWORD";

export class BackupCryptoError extends Error {
  readonly code: BackupCryptoErrorCode;

  constructor(code: BackupCryptoErrorCode, message: string) {
    super(message);
    this.name = "BackupCryptoError";
    this.code = code;
  }
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function asBufferSource(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

function isBase64(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    return bytesToBase64(base64ToBytes(value)).length > 0;
  } catch {
    return false;
  }
}

export function isEncryptedBackupEnvelope(parsed: unknown): parsed is EncryptedBackupEnvelope {
  const row = asRecord(parsed);
  if (row.format !== ENCRYPTED_BACKUP_FORMAT) return false;
  if (row.version !== ENCRYPTED_BACKUP_VERSION) return false;
  if (row.kdf !== BACKUP_KDF) return false;
  if (row.iterations !== BACKUP_KDF_ITERATIONS) return false;
  if (row.cipher !== BACKUP_CIPHER) return false;
  if (typeof row.includesKeys !== "boolean") return false;
  if (typeof row.exportedAt !== "string" || !row.exportedAt.trim()) return false;
  if (!isBase64(row.salt) || !isBase64(row.iv) || !isBase64(row.ciphertext)) return false;
  try {
    return base64ToBytes(row.salt).length === BACKUP_SALT_BYTES && base64ToBytes(row.iv).length === BACKUP_IV_BYTES;
  } catch {
    return false;
  }
}

function requirePassword(password: string): string {
  const value = password.normalize("NFKC");
  if (value.length < MIN_BACKUP_PASSWORD_LENGTH) {
    throw new BackupCryptoError("WEAK_PASSWORD", "Password must be at least 6 characters.");
  }
  return value;
}

async function deriveAesKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", asBufferSource(textEncoder.encode(password)), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: asBufferSource(salt), iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

function backupHasKeys(backup: PocketBackup): boolean {
  if (backup.data.xaiApiKey.trim()) return true;
  return Object.values(backup.data.providers).some((provider) => Boolean(provider.apiKey.trim()));
}

export async function encryptBackup(
  backup: PocketBackup,
  password: string,
  options: { includeKeys: boolean },
): Promise<EncryptedBackupEnvelope> {
  const secret = requirePassword(password);
  const includeKeys = Boolean(options.includeKeys);
  const payload: PocketBackup = {
    version: backup.version || BACKUP_VERSION,
    exportedAt: backup.exportedAt || new Date().toISOString(),
    data: includeKeys ? backup.data : stripBackupKeys(backup.data),
  };
  const salt = crypto.getRandomValues(new Uint8Array(BACKUP_SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(BACKUP_IV_BYTES));
  const key = await deriveAesKey(secret, salt, BACKUP_KDF_ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: asBufferSource(iv) },
    key,
    asBufferSource(textEncoder.encode(JSON.stringify(payload))),
  );
  return {
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_VERSION,
    kdf: BACKUP_KDF,
    iterations: BACKUP_KDF_ITERATIONS,
    cipher: BACKUP_CIPHER,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
    includesKeys: includeKeys && backupHasKeys(payload),
    exportedAt: payload.exportedAt,
  };
}

export async function decryptBackup(envelope: unknown, password: string): Promise<PocketBackup> {
  if (!isEncryptedBackupEnvelope(envelope)) {
    throw new BackupCryptoError("INVALID_ENVELOPE", "This file is not a valid Pocketto encrypted backup.");
  }
  const secret = password.normalize("NFKC");
  if (!secret) {
    throw new BackupCryptoError("WRONG_PASSWORD", "Wrong password or damaged backup.");
  }
  let plain: ArrayBuffer;
  try {
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    const ciphertext = base64ToBytes(envelope.ciphertext);
    const key = await deriveAesKey(secret, salt, envelope.iterations);
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: asBufferSource(iv) }, key, asBufferSource(ciphertext));
  } catch (error) {
    if (error instanceof BackupCryptoError) throw error;
    throw new BackupCryptoError("WRONG_PASSWORD", "Wrong password or damaged backup.");
  }
  try {
    const parsed = JSON.parse(textDecoder.decode(plain)) as unknown;
    const data = parseBackup(JSON.stringify(parsed));
    const root = asRecord(parsed);
    return {
      version: typeof root.version === "number" ? root.version : BACKUP_VERSION,
      exportedAt: typeof root.exportedAt === "string" ? root.exportedAt : envelope.exportedAt,
      data,
    };
  } catch {
    throw new BackupCryptoError("INVALID_ENVELOPE", "The encrypted backup could not be read.");
  }
}
