/**
 * MindCore DataBank - Unit Tests
 * Feature 9: Personal Data Bank - Test Suite
 */

import { mkdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { DataBank, encrypt, decrypt, generateId, getMachineFingerprint } from "./index.js";

// Test database path
const TEST_DB_DIR = join(tmpdir(), "mindcore-test-" + Date.now());
const TEST_DB_PATH = join(TEST_DB_DIR, "test-databank.db");

describe("DataBank", () => {
  let bank: DataBank;

  beforeEach(async () => {
    // Create test directory
    if (!existsSync(TEST_DB_DIR)) {
      mkdirSync(TEST_DB_DIR, { recursive: true });
    }

    // Open test database
    bank = await DataBank.open({
      password: "test-password-123",
      dbPath: TEST_DB_PATH,
      enableAudit: true,
    });
  });

  afterEach(async () => {
    // Close database if still open
    try {
      await bank.close();
    } catch {
      // Database may already be closed
    }

    // Clean up test directory
    if (existsSync(TEST_DB_DIR)) {
      rmSync(TEST_DB_DIR, { recursive: true, force: true });
    }
  });

  describe("Basic Operations", () => {
    it("should store and retrieve data", async () => {
      const testData = { name: "test", value: 42 };
      await bank.put("system", "test-key", testData);

      const retrieved = await bank.get("system", "test-key");
      expect(retrieved).toEqual(testData);
    });

    it("should return null for non-existent key", async () => {
      const result = await bank.get("system", "non-existent");
      expect(result).toBeNull();
    });

    it("should check if key exists", async () => {
      await bank.put("system", "exists-key", { data: true });

      expect(await bank.has("system", "exists-key")).toBe(true);
      expect(await bank.has("system", "not-exists")).toBe(false);
    });

    it("should list keys in a module", async () => {
      await bank.put("spatial", "key1", { a: 1 });
      await bank.put("spatial", "key2", { b: 2 });
      await bank.put("behavior", "key3", { c: 3 });

      const spatialKeys = await bank.keys("spatial");
      expect(spatialKeys).toContain("key1");
      expect(spatialKeys).toContain("key2");
      expect(spatialKeys).not.toContain("key3");
    });

    it("should delete data", async () => {
      await bank.put("system", "delete-me", { data: true });
      expect(await bank.has("system", "delete-me")).toBe(true);

      const deleted = await bank.delete("system", "delete-me");
      expect(deleted).toBe(true);
      expect(await bank.has("system", "delete-me")).toBe(false);
    });

    it("should return false when deleting non-existent key", async () => {
      const deleted = await bank.delete("system", "non-existent");
      expect(deleted).toBe(false);
    });
  });

  describe("Encryption", () => {
    it("should encrypt and decrypt data correctly", () => {
      const plaintext = { secret: "data", number: 123 };
      const password = "encryption-key";

      const encrypted = encrypt(plaintext, password);
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.iv).toBeDefined();
      expect(encrypted.authTag).toBeDefined();
      expect(encrypted.salt).toBeDefined();

      const decrypted = decrypt(encrypted, password);
      expect(decrypted).toEqual(plaintext);
    });

    it("should fail to decrypt with wrong password", () => {
      const plaintext = { data: "secret" };
      const encrypted = encrypt(plaintext, "correct-password");

      expect(() => {
        decrypt(encrypted, "wrong-password");
      }).toThrow("Decryption failed");
    });

    it("should generate unique IDs", () => {
      const id1 = generateId();
      const id2 = generateId();

      expect(id1).not.toEqual(id2);
      expect(id1).toHaveLength(32); // 16 bytes = 32 hex chars
    });

    it("should generate machine fingerprint", () => {
      const fingerprint = getMachineFingerprint();
      expect(fingerprint).toBeDefined();
      expect(fingerprint).toHaveLength(64); // SHA-256 = 64 hex chars
    });
  });

  describe("Module Isolation", () => {
    it("should isolate data between modules", async () => {
      await bank.put("spatial", "shared-key", { module: "spatial" });
      await bank.put("behavior", "shared-key", { module: "behavior" });

      const spatialData = await bank.get("spatial", "shared-key");
      const behaviorData = await bank.get("behavior", "shared-key");

      expect(spatialData).toEqual({ module: "spatial" });
      expect(behaviorData).toEqual({ module: "behavior" });
    });
  });

  describe("Audit Log", () => {
    it("should log write operations", async () => {
      await bank.put("system", "audit-test", { data: true });

      const audit = await bank.audit.query({
        module: "system",
        operation: "write",
      });

      expect(audit.length).toBeGreaterThan(0);
      expect(audit[0].key).toBe("audit-test");
      expect(audit[0].success).toBe(true);
    });

    it("should log read operations", async () => {
      await bank.put("system", "read-test", { data: true });
      await bank.get("system", "read-test");

      const audit = await bank.audit.query({
        module: "system",
        operation: "read",
      });

      expect(audit.length).toBeGreaterThan(0);
    });

    it("should provide audit statistics", async () => {
      await bank.put("system", "stats-test", { data: true });

      const stats = await bank.audit.getStats();
      expect(stats.totalEntries).toBeGreaterThan(0);
      expect(stats.oldestEntry).toBeDefined();
    });
  });

  describe("Export/Import", () => {
    it("should export and import data", async () => {
      // Store test data
      await bank.put("spatial", "export-key", { location: "office" });
      await bank.put("behavior", "habit-key", { pattern: "morning" });

      // Export
      const exported = await bank.export();
      expect(exported.version).toBe("1.0.0");
      expect(exported.modules.spatial.length).toBeGreaterThan(0);
      expect(exported.modules.behavior.length).toBeGreaterThan(0);
      expect(exported.integrityHash).toBeDefined();

      // Close and reopen with new database
      await bank.close();

      const newDbPath = join(TEST_DB_DIR, "import-test.db");
      const newBank = await DataBank.open({
        password: "test-password-123",
        dbPath: newDbPath,
      });

      // Import
      await newBank.import(exported, "test-password-123");

      // Verify
      const spatialData = await newBank.get("spatial", "export-key");
      expect(spatialData).toEqual({ location: "office" });

      await newBank.close();
    });

    it("should fail import with wrong password", async () => {
      const exported = await bank.export();

      await expect(bank.import(exported, "wrong-password")).rejects.toThrow(
        "Integrity check failed",
      );
    });
  });
});
