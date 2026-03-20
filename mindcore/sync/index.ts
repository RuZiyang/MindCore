/**
 * Cross-Platform Sync - Public API
 *
 * Provides real-time synchronization across devices using CRDTs.
 */

export {
  SyncDocumentType,
  SyncPeer,
  SyncOperation,
  SyncConfig,
  SyncSession,
  SyncState,
  SyncError,
  DocumentSyncStatus,
  SyncConflict,
  SyncEventType,
  SyncEvent,
  SyncProvider,
  CRDTDocument,
  SyncStatistics,
} from "./types.js";

export {
  LWWRegister,
  GSet,
  ORSet,
  LWWElemSet,
  CRDTMap,
  VectorClock,
  SyncDocument,
} from "./crdt.js";

export { SyncEngine } from "./engine.js";
