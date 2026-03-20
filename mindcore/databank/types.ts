/**
 * MindCore DataBank - Type Definitions
 * Feature 9: Personal Data Bank - Data Sovereignty Foundation
 */

/**
 * Module identifier for data isolation
 * Each MindCore feature has its own namespace
 */
export type DataBankModule =
  | "spatial" // Feature 1: Spatial awareness topology
  | "behavior" // Feature 3: Behavior learning engine
  | "timemachine" // Feature 4: Time machine + cloud recycle bin
  | "sync" // Feature 8: Cross-platform unified mind
  | "emotion" // Feature 16: Emotional computing
  | "knowledge" // Feature 20: User knowledge base
  | "branch" // Feature 19: Conversation branching
  | "system"; // Internal system data

/**
 * Encryption configuration
 */
export interface CryptoConfig {
  /** PBKDF2 iterations (default: 100000) */
  iterations: number;
  /** Key length in bits (default: 256) */
  keyLength: number;
  /** Digest algorithm (default: sha256) */
  digest: string;
}

/**
 * Encrypted record structure
 */
export interface EncryptedRecord {
  /** Unique identifier */
  id: string;
  /** Module namespace */
  module: DataBankModule;
  /** Key within module */
  key: string;
  /** Encrypted data (base64) */
  ciphertext: string;
  /** Authentication tag (base64) */
  authTag: string;
  /** Initialization vector (base64) */
  iv: string;
  /** Salt for key derivation (base64) */
  salt: string;
  /** Record version for migration */
  version: number;
  /** Creation timestamp */
  createdAt: number;
  /** Last update timestamp */
  updatedAt: number;
}

/**
 * Audit log entry
 */
export interface AuditEntry {
  /** Unique entry ID */
  id: string;
  /** Timestamp */
  timestamp: number;
  /** Module accessed */
  module: DataBankModule;
  /** Key accessed */
  key: string;
  /** Operation type */
  operation: "read" | "write" | "delete" | "export";
  /** Success status */
  success: boolean;
  /** Optional error message */
  error?: string;
  /** Process ID */
  pid: number;
  /** Session ID if available */
  sessionId?: string;
}

/**
 * DataBank configuration options
 */
export interface DataBankOptions {
  /** User password for key derivation */
  password: string;
  /** Database file path (default: ~/.mindcore/databank.db) */
  dbPath?: string;
  /** Crypto configuration */
  crypto?: Partial<CryptoConfig>;
  /** Enable audit logging (default: true) */
  enableAudit?: boolean;
}

/**
 * Query options for audit log
 */
export interface AuditQuery {
  /** Filter by module */
  module?: DataBankModule;
  /** Filter by key pattern */
  keyPattern?: string;
  /** Filter by operation */
  operation?: AuditEntry["operation"];
  /** Start timestamp */
  since?: number;
  /** End timestamp */
  until?: number;
  /** Maximum results (default: 100) */
  limit?: number;
  /** Offset for pagination */
  offset?: number;
}

/**
 * Export format for data portability
 * Note: Format is coupled with MindCore algorithms
 */
export interface DataBankExport {
  /** Export version */
  version: string;
  /** Export timestamp */
  exportedAt: number;
  /** Encrypted data bundles by module */
  modules: Record<DataBankModule, EncryptedBundle[]>;
  /** Export integrity hash */
  integrityHash: string;
}

/**
 * Encrypted data bundle for export
 */
export interface EncryptedBundle {
  key: string;
  ciphertext: string;
  authTag: string;
  iv: string;
  salt: string;
  version: number;
  createdAt: number;
  updatedAt: number;
}

/**
 * Data access permissions for modules
 */
export interface ModulePermissions {
  /** Module identifier */
  module: DataBankModule;
  /** Allowed operations */
  allowed: Array<"read" | "write" | "delete">;
  /** Data purpose description (for user consent) */
  purpose: string;
}

/**
 * DataBank instance interface
 */
export interface IDataBank {
  /** Store encrypted data */
  put<T>(module: DataBankModule, key: string, value: T): Promise<void>;
  /** Retrieve and decrypt data */
  get<T>(module: DataBankModule, key: string): Promise<T | null>;
  /** Delete data */
  delete(module: DataBankModule, key: string): Promise<boolean>;
  /** Check if key exists */
  has(module: DataBankModule, key: string): Promise<boolean>;
  /** List keys in module */
  keys(module: DataBankModule): Promise<string[]>;
  /** Query audit log */
  audit: {
    query(options: AuditQuery): Promise<AuditEntry[]>;
    getStats(): Promise<{ totalEntries: number; oldestEntry: number | null }>;
  };
  /** Export all data */
  export(): Promise<DataBankExport>;
  /** Import data (requires password verification) */
  import(data: DataBankExport, password: string): Promise<void>;
  /** Close database connection */
  close(): Promise<void>;
}
