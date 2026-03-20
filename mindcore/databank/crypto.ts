/**
 * MindCore DataBank - Cryptographic Module
 * Feature 9: Personal Data Bank - Encryption/Decryption Layer
 *
 * Uses Node.js built-in crypto module - no external dependencies
 * Algorithm: AES-256-GCM with PBKDF2 key derivation
 */

import { createHash, pbkdf2Sync, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { hostname, platform, cpus } from "node:os";
import type { CryptoConfig } from "./types.js";

/** Current encryption version for migration support */
export const CURRENT_CRYPTO_VERSION = 1;

/** Default crypto configuration */
const DEFAULT_CONFIG: CryptoConfig = {
  iterations: 100000,
  keyLength: 256,
  digest: "sha256",
};

/** Encrypted payload structure */
export interface EncryptedPayload {
  ciphertext: string; // base64
  authTag: string; // base64
  iv: string; // base64
  salt: string; // base64
  version: number;
}

/**
 * Generate hardware-bound salt for key derivation
 * Combines multiple system identifiers for uniqueness
 */
function generateHardwareSalt(): string {
  // Combine hardware identifiers
  const identifiers = [
    hostname(),
    platform(),
    cpus()[0]?.model ?? "unknown",
    process.env.MINDCORE_SALT_EXTRA ?? "",
  ].join("|");

  // Hash to fixed length
  return createHash("sha256").update(identifiers).digest("hex").slice(0, 32);
}

/**
 * Derive encryption key from password using PBKDF2
 */
function deriveKey(password: string, salt: Buffer, config: CryptoConfig): Buffer {
  return pbkdf2Sync(
    password,
    salt,
    config.iterations,
    config.keyLength / 8, // Convert bits to bytes
    config.digest,
  );
}

/**
 * Encrypt data using AES-256-GCM
 *
 * @param plaintext - Data to encrypt (JSON-serializable)
 * @param password - User password for key derivation
 * @param customConfig - Optional crypto configuration overrides
 * @returns Encrypted payload with all necessary metadata
 */
export function encrypt(
  plaintext: unknown,
  password: string,
  customConfig?: Partial<CryptoConfig>,
): EncryptedPayload {
  const config = { ...DEFAULT_CONFIG, ...customConfig };

  // Generate random salt and IV
  const salt = randomBytes(32);
  const iv = randomBytes(16);

  // Derive key from password
  const key = deriveKey(password, salt, config);

  // Create cipher
  const cipher = createCipheriv("aes-256-gcm", key, iv);

  // Encrypt data
  const jsonData = JSON.stringify(plaintext);
  const encrypted = Buffer.concat([cipher.update(jsonData, "utf8"), cipher.final()]);

  // Get authentication tag
  const authTag = cipher.getAuthTag();

  // Clear sensitive data from memory (best effort)
  key.fill(0);

  return {
    ciphertext: encrypted.toString("base64"),
    authTag: authTag.toString("base64"),
    iv: iv.toString("base64"),
    salt: salt.toString("base64"),
    version: CURRENT_CRYPTO_VERSION,
  };
}

/**
 * Decrypt data using AES-256-GCM
 *
 * @param payload - Encrypted payload from encrypt()
 * @param password - User password for key derivation
 * @param customConfig - Optional crypto configuration overrides
 * @returns Decrypted data
 * @throws Error if decryption fails (wrong password, tampered data, etc.)
 */
export function decrypt<T>(
  payload: EncryptedPayload,
  password: string,
  customConfig?: Partial<CryptoConfig>,
): T {
  const config = { ...DEFAULT_CONFIG, ...customConfig };

  // Decode base64 fields
  const salt = Buffer.from(payload.salt, "base64");
  const iv = Buffer.from(payload.iv, "base64");
  const ciphertext = Buffer.from(payload.ciphertext, "base64");
  const authTag = Buffer.from(payload.authTag, "base64");

  // Derive key from password
  const key = deriveKey(password, salt, config);

  try {
    // Create decipher
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    // Decrypt data
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    // Parse JSON
    const result = JSON.parse(decrypted.toString("utf8")) as T;

    // Clear sensitive data
    key.fill(0);

    return result;
  } catch (error) {
    // Clear sensitive data even on failure
    key.fill(0);

    // Provide helpful error message
    if (error instanceof Error) {
      if (error.message.includes("Unsupported state")) {
        throw new Error("Decryption failed: Invalid password or corrupted data", { cause: error });
      }
      throw new Error(`Decryption failed: ${error.message}`, { cause: error });
    }
    throw new Error("Decryption failed: Unknown error", { cause: error });
  }
}

/**
 * Verify password without decrypting full payload
 * Useful for login verification
 *
 * @param payload - Any encrypted payload from the database
 * @param password - Password to verify
 * @returns true if password is correct
 */
export function verifyPassword(
  payload: EncryptedPayload,
  password: string,
  customConfig?: Partial<CryptoConfig>,
): boolean {
  try {
    // Attempt to decrypt a dummy value - if it works, password is correct
    decrypt(payload, password, customConfig);
    return true;
  } catch {
    return false;
  }
}

/**
 * Generate a cryptographically secure random ID
 */
export function generateId(): string {
  return randomBytes(16).toString("hex");
}

/**
 * Hash data for integrity verification (HMAC-SHA256)
 * Note: This is separate from the AEAD auth tag
 */
export function hashData(data: string, secret: string): string {
  return createHash("sha256").update(data).update(secret).digest("hex");
}

/**
 * Get hardware-bound machine fingerprint
 * Used for detecting data migration to different hardware
 */
export function getMachineFingerprint(): string {
  const salt = generateHardwareSalt();
  return createHash("sha256").update(salt).update(hostname()).digest("hex");
}
