/**
 * MindCore DataBank - Storage Layer
 * Feature 9: Personal Data Bank - SQLite-based Encrypted Storage
 *
 * Uses Node.js built-in node:sqlite module (Node >= 22)
 * No external SQLite dependencies required
 */

import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { encrypt, decrypt, generateId, hashData, getMachineFingerprint } from "./crypto.js";
import type {
  DataBankModule,
  DataBankOptions,
  AuditEntry,
  AuditQuery,
  DataBankExport,
  EncryptedBundle,
  IDataBank,
  CryptoConfig,
} from "./types.js";

/** Default database path */
const DEFAULT_DB_PATH = join(homedir(), ".mindcore", "databank.db");

/** Schema version for migrations */
const SCHEMA_VERSION = 1;

/**
 * SQL schema for DataBank tables
 */
const SCHEMA_SQL = `
-- Main data table: stores encrypted records
CREATE TABLE IF NOT EXISTS databank_records (
  id TEXT PRIMARY KEY,
  module TEXT NOT NULL,
  key TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  iv TEXT NOT NULL,
  salt TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(module, key)
);

-- Index for module-based queries
CREATE INDEX IF NOT EXISTS idx_records_module ON databank_records(module);

-- Audit log table
CREATE TABLE IF NOT EXISTS databank_audit (
  id TEXT PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  module TEXT NOT NULL,
  key TEXT NOT NULL,
  operation TEXT NOT NULL,
  success INTEGER NOT NULL,
  error TEXT,
  pid INTEGER NOT NULL,
  session_id TEXT
);

-- Index for audit queries
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON databank_audit(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_module ON databank_audit(module);

-- Metadata table
CREATE TABLE IF NOT EXISTS databank_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Insert schema version
INSERT OR REPLACE INTO databank_meta (key, value) VALUES ('schema_version', '${SCHEMA_VERSION}');
INSERT OR REPLACE INTO databank_meta (key, value) VALUES ('machine_fingerprint', ?);
`;

/**
 * DataBank implementation using SQLite
 */
export class DataBank implements IDataBank {
  private db: DatabaseSync;
  private password: string;
  private cryptoConfig: CryptoConfig;
  private enableAudit: boolean;
  private dbPath: string;

  /**
   * Open or create a DataBank instance
   */
  static async open(options: DataBankOptions): Promise<DataBank> {
    const dbPath = options.dbPath ?? DEFAULT_DB_PATH;

    // Ensure directory exists
    mkdirSync(dirname(dbPath), { recursive: true });

    // Lazy load node:sqlite to handle runtime availability
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(dbPath);

    // Enable WAL mode for better concurrency
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");

    // Initialize schema
    const fingerprint = getMachineFingerprint();
    db.exec(SCHEMA_SQL.replace("?", `'${fingerprint}'`));

    return new DataBank(db, options);
  }

  private constructor(db: DatabaseSync, options: DataBankOptions) {
    this.db = db;
    this.password = options.password;
    this.cryptoConfig = {
      iterations: options.crypto?.iterations ?? 100000,
      keyLength: options.crypto?.keyLength ?? 256,
      digest: options.crypto?.digest ?? "sha256",
    };
    this.enableAudit = options.enableAudit ?? true;
    this.dbPath = options.dbPath ?? DEFAULT_DB_PATH;
  }

  /**
   * Store encrypted data
   */
  async put<T>(module: DataBankModule, key: string, value: T): Promise<void> {
    const encrypted = encrypt(value, this.password, this.cryptoConfig);
    const now = Date.now();
    const id = generateId();

    const stmt = this.db.prepare(`
      INSERT INTO databank_records
        (id, module, key, ciphertext, auth_tag, iv, salt, version, created_at, updated_at)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(module, key) DO UPDATE SET
        ciphertext = excluded.ciphertext,
        auth_tag = excluded.auth_tag,
        iv = excluded.iv,
        salt = excluded.salt,
        version = excluded.version,
        updated_at = excluded.updated_at
    `);

    try {
      stmt.run(
        id,
        module,
        key,
        encrypted.ciphertext,
        encrypted.authTag,
        encrypted.iv,
        encrypted.salt,
        encrypted.version,
        now,
        now,
      );

      await this.logAudit(module, key, "write", true);
    } catch (error) {
      await this.logAudit(module, key, "write", false, String(error));
      throw error;
    }
  }

  /**
   * Retrieve and decrypt data
   */
  async get<T>(module: DataBankModule, key: string): Promise<T | null> {
    const stmt = this.db.prepare(`
      SELECT ciphertext, auth_tag, iv, salt, version
      FROM databank_records
      WHERE module = ? AND key = ?
    `);

    const row = stmt.get(module, key) as
      | {
          ciphertext: string;
          auth_tag: string;
          iv: string;
          salt: string;
          version: number;
        }
      | undefined;

    if (!row) {
      await this.logAudit(module, key, "read", true);
      return null;
    }

    try {
      const payload = {
        ciphertext: row.ciphertext,
        authTag: row.auth_tag,
        iv: row.iv,
        salt: row.salt,
        version: row.version,
      };

      const decrypted = decrypt<T>(payload, this.password, this.cryptoConfig);
      await this.logAudit(module, key, "read", true);
      return decrypted;
    } catch (error) {
      await this.logAudit(module, key, "read", false, String(error));
      throw error;
    }
  }

  /**
   * Delete data
   */
  async delete(module: DataBankModule, key: string): Promise<boolean> {
    const stmt = this.db.prepare(`
      DELETE FROM databank_records
      WHERE module = ? AND key = ?
    `);

    try {
      const result = stmt.run(module, key);
      const deleted = (result.changes ?? 0) > 0;
      await this.logAudit(module, key, "delete", deleted);
      return deleted;
    } catch (error) {
      await this.logAudit(module, key, "delete", false, String(error));
      throw error;
    }
  }

  /**
   * Check if key exists
   */
  async has(module: DataBankModule, key: string): Promise<boolean> {
    const stmt = this.db.prepare(`
      SELECT 1 FROM databank_records
      WHERE module = ? AND key = ?
    `);

    const row = stmt.get(module, key);
    return row !== undefined;
  }

  /**
   * List all keys in a module
   */
  async keys(module: DataBankModule): Promise<string[]> {
    const stmt = this.db.prepare(`
      SELECT key FROM databank_records
      WHERE module = ?
      ORDER BY key
    `);

    const rows = stmt.all(module) as Array<{ key: string }>;
    return rows.map((r) => r.key);
  }

  /**
   * Audit log interface
   */
  audit = {
    /**
     * Query audit log with filters
     */
    query: async (options: AuditQuery): Promise<AuditEntry[]> => {
      const conditions: string[] = [];
      const params: (string | number)[] = [];

      if (options.module) {
        conditions.push("module = ?");
        params.push(options.module);
      }

      if (options.keyPattern) {
        conditions.push("key LIKE ?");
        params.push(`%${options.keyPattern}%`);
      }

      if (options.operation) {
        conditions.push("operation = ?");
        params.push(options.operation);
      }

      if (options.since) {
        conditions.push("timestamp >= ?");
        params.push(options.since);
      }

      if (options.until) {
        conditions.push("timestamp <= ?");
        params.push(options.until);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const limit = options.limit ?? 100;
      const offset = options.offset ?? 0;

      const stmt = this.db.prepare(`
        SELECT id, timestamp, module, key, operation, success, error, pid, session_id
        FROM databank_audit
        ${whereClause}
        ORDER BY timestamp DESC
        LIMIT ? OFFSET ?
      `);

      const rows = stmt.all(...params, limit, offset) as Array<{
        id: string;
        timestamp: number;
        module: DataBankModule;
        key: string;
        operation: AuditEntry["operation"];
        success: number;
        error: string | null;
        pid: number;
        session_id: string | null;
      }>;

      return rows.map((r) => ({
        id: r.id,
        timestamp: r.timestamp,
        module: r.module,
        key: r.key,
        operation: r.operation,
        success: r.success === 1,
        error: r.error ?? undefined,
        pid: r.pid,
        sessionId: r.session_id ?? undefined,
      }));
    },

    /**
     * Get audit statistics
     */
    getStats: async (): Promise<{ totalEntries: number; oldestEntry: number | null }> => {
      const countStmt = this.db.prepare("SELECT COUNT(*) as count FROM databank_audit");
      const countRow = countStmt.get() as { count: number };

      const oldestStmt = this.db.prepare("SELECT MIN(timestamp) as oldest FROM databank_audit");
      const oldestRow = oldestStmt.get() as { oldest: number | null };

      return {
        totalEntries: countRow.count,
        oldestEntry: oldestRow.oldest,
      };
    },
  };

  /**
   * Export all encrypted data
   */
  async export(): Promise<DataBankExport> {
    const stmt = this.db.prepare(`
      SELECT module, key, ciphertext, auth_tag, iv, salt, version, created_at, updated_at
      FROM databank_records
      ORDER BY module, key
    `);

    const rows = stmt.all() as Array<{
      module: DataBankModule;
      key: string;
      ciphertext: string;
      auth_tag: string;
      iv: string;
      salt: string;
      version: number;
      created_at: number;
      updated_at: number;
    }>;

    // Group by module
    const modules: Record<DataBankModule, EncryptedBundle[]> = {
      spatial: [],
      behavior: [],
      timemachine: [],
      sync: [],
      emotion: [],
      knowledge: [],
      branch: [],
      system: [],
    };

    for (const row of rows) {
      modules[row.module].push({
        key: row.key,
        ciphertext: row.ciphertext,
        authTag: row.auth_tag,
        iv: row.iv,
        salt: row.salt,
        version: row.version,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    }

    const exportData: DataBankExport = {
      version: "1.0.0",
      exportedAt: Date.now(),
      modules,
      integrityHash: "", // Will be filled below
    };

    // Calculate integrity hash
    const secret = this.password.slice(0, 16); // Use first 16 chars of password as secret
    exportData.integrityHash = hashData(JSON.stringify(modules), secret);

    await this.logAudit("system", "export", "export", true);

    return exportData;
  }

  /**
   * Import data from export
   */
  async import(data: DataBankExport, password: string): Promise<void> {
    // Verify integrity
    const secret = password.slice(0, 16);
    const computedHash = hashData(JSON.stringify(data.modules), secret);

    if (computedHash !== data.integrityHash) {
      throw new Error("Import failed: Integrity check failed - data may be corrupted");
    }

    // Import each module's data
    for (const [module, bundles] of Object.entries(data.modules)) {
      for (const bundle of bundles) {
        const stmt = this.db.prepare(`
          INSERT INTO databank_records
            (id, module, key, ciphertext, auth_tag, iv, salt, version, created_at, updated_at)
          VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(module, key) DO UPDATE SET
            ciphertext = excluded.ciphertext,
            auth_tag = excluded.auth_tag,
            iv = excluded.iv,
            salt = excluded.salt,
            version = excluded.version,
            updated_at = excluded.updated_at
        `);

        stmt.run(
          generateId(),
          module,
          bundle.key,
          bundle.ciphertext,
          bundle.authTag,
          bundle.iv,
          bundle.salt,
          bundle.version,
          bundle.createdAt,
          bundle.updatedAt,
        );
      }
    }

    await this.logAudit("system", "import", "write", true);
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    this.db.close();
  }

  /**
   * Log audit entry
   */
  private async logAudit(
    module: DataBankModule,
    key: string,
    operation: AuditEntry["operation"],
    success: boolean,
    error?: string,
  ): Promise<void> {
    if (!this.enableAudit) {
      return;
    }

    const stmt = this.db.prepare(`
      INSERT INTO databank_audit
        (id, timestamp, module, key, operation, success, error, pid, session_id)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      generateId(),
      Date.now(),
      module,
      key,
      operation,
      success ? 1 : 0,
      error ?? null,
      process.pid,
      process.env.MINDCORE_SESSION_ID ?? null,
    );
  }
}
