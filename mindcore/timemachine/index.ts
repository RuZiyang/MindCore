/**
 * TimeMachine + Cloud Recycle Bin - Public API
 *
 * Provides file versioning, snapshots, and recovery capabilities.
 */

export {
  Snapshot,
  SnapshotType,
  SnapshotFile,
  RecycleBinItem,
  FileMetadata,
  TimeMachineConfig,
  RecoveryOptions,
  SnapshotComparison,
  StorageStats,
  SyncStatus,
  SyncError,
  TimeMachineEventType,
  TimeMachineEvent,
} from "./types.js";

export { ContentStorage } from "./storage.js";
export { TimeMachineEngine } from "./engine.js";
