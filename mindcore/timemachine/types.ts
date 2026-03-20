/**
 * TimeMachine + Cloud Recycle Bin - Type Definitions
 *
 * Provides file versioning, snapshots, and recovery capabilities.
 */

/**
 * Snapshot metadata
 */
export interface Snapshot {
  /** Unique snapshot ID */
  id: string;
  /** Snapshot timestamp */
  timestamp: number;
  /** Snapshot type */
  type: SnapshotType;
  /** Files included in snapshot */
  files: SnapshotFile[];
  /** Total size in bytes */
  totalSize: number;
  /** Snapshot tags */
  tags: string[];
  /** User notes */
  notes?: string;
}

/**
 * Snapshot types
 */
export enum SnapshotType {
  /** Automatic periodic snapshot */
  AUTO = "auto",
  /** Manual user-created snapshot */
  MANUAL = "manual",
  /** Pre-operation snapshot */
  PRE_OPERATION = "pre_operation",
  /** System checkpoint */
  CHECKPOINT = "checkpoint",
}

/**
 * File entry in a snapshot
 */
export interface SnapshotFile {
  /** File path */
  path: string;
  /** File hash for deduplication */
  hash: string;
  /** File size in bytes */
  size: number;
  /** Last modified time */
  mtime: number;
  /** File permissions */
  mode: number;
  /** Content storage key */
  storageKey: string;
}

/**
 * Recycle bin item
 */
export interface RecycleBinItem {
  /** Unique item ID */
  id: string;
  /** Original file path */
  originalPath: string;
  /** Deletion timestamp */
  deletedAt: number;
  /** Scheduled permanent deletion time */
  expiresAt: number;
  /** File metadata */
  metadata: FileMetadata;
  /** Storage location */
  storagePath: string;
  /** Deletion source (which device/app) */
  source: string;
}

/**
 * File metadata for recycle bin
 */
export interface FileMetadata {
  /** File name */
  name: string;
  /** File size in bytes */
  size: number;
  /** Original modification time */
  mtime: number;
  /** File type/MIME */
  mimeType: string;
  /** Original permissions */
  mode: number;
}

/**
 * Snapshot configuration
 */
export interface TimeMachineConfig {
  /** Enable automatic snapshots */
  autoSnapshot: boolean;
  /** Snapshot interval in minutes */
  snapshotIntervalMinutes: number;
  /** Maximum snapshots to keep */
  maxSnapshots: number;
  /** Paths to include in snapshots */
  includePaths: string[];
  /** Paths to exclude */
  excludePaths: string[];
  /** Storage location for snapshots */
  storagePath: string;
  /** Enable compression */
  compressionEnabled: boolean;
  /** Compression level (1-9) */
  compressionLevel: number;
  /** Recycle bin retention days */
  recycleBinRetentionDays: number;
  /** Maximum recycle bin size in MB */
  maxRecycleBinSizeMb: number;
}

/**
 * Recovery options
 */
export interface RecoveryOptions {
  /** Target path for recovery */
  targetPath: string;
  /** Overwrite existing files */
  overwrite: boolean;
  /** Restore permissions */
  restorePermissions: boolean;
  /** Create intermediate directories */
  createDirs: boolean;
}

/**
 * Comparison result between snapshots
 */
export interface SnapshotComparison {
  /** Added files */
  added: string[];
  /** Modified files */
  modified: string[];
  /** Deleted files */
  deleted: string[];
  /** Unchanged files */
  unchanged: string[];
}

/**
 * Storage usage statistics
 */
export interface StorageStats {
  /** Total storage used in bytes */
  totalUsed: number;
  /** Snapshots storage in bytes */
  snapshotsUsed: number;
  /** Recycle bin storage in bytes */
  recycleBinUsed: number;
  /** Deduplication savings in bytes */
  dedupSavings: number;
  /** Number of snapshots */
  snapshotCount: number;
  /** Number of items in recycle bin */
  recycleBinCount: number;
}

/**
 * Sync status for cloud recycle bin
 */
export interface SyncStatus {
  /** Last sync timestamp */
  lastSyncAt: number | null;
  /** Sync in progress */
  isSyncing: boolean;
  /** Pending uploads */
  pendingUploads: number;
  /** Pending downloads */
  pendingDownloads: number;
  /** Sync errors */
  errors: SyncError[];
}

/**
 * Sync error entry
 */
export interface SyncError {
  /** Error timestamp */
  timestamp: number;
  /** Item path */
  path: string;
  /** Error message */
  error: string;
  /** Retry count */
  retryCount: number;
}

/**
 * TimeMachine event types
 */
export enum TimeMachineEventType {
  SNAPSHOT_CREATED = "snapshot_created",
  SNAPSHOT_DELETED = "snapshot_deleted",
  FILE_RESTORED = "file_restored",
  ITEM_DELETED = "item_deleted",
  ITEM_RESTORED = "item_restored",
  SYNC_STARTED = "sync_started",
  SYNC_COMPLETED = "sync_completed",
  SYNC_FAILED = "sync_failed",
  STORAGE_FULL = "storage_full",
}

/**
 * TimeMachine event
 */
export interface TimeMachineEvent {
  /** Event type */
  type: TimeMachineEventType;
  /** Event timestamp */
  timestamp: number;
  /** Event data */
  data: Record<string, unknown>;
}
