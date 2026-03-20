/**
 * Cross-Platform Sync - Type Definitions
 *
 * Provides real-time synchronization across devices using CRDTs.
 */

/**
 * Sync document types
 */
export enum SyncDocumentType {
  SPATIAL_GRAPH = "spatial_graph",
  BEHAVIOR_MODEL = "behavior_model",
  KNOWLEDGE_BASE = "knowledge_base",
  CONVERSATION = "conversation",
  SETTINGS = "settings",
  TIMEMACHINE = "timemachine",
}

/**
 * Sync peer information
 */
export interface SyncPeer {
  /** Unique peer ID */
  id: string;
  /** Peer display name */
  name: string;
  /** Device type */
  deviceType: "desktop" | "mobile" | "web" | "server";
  /** Last seen timestamp */
  lastSeen: number;
  /** Current status */
  status: "online" | "offline" | "syncing";
  /** Supported document types */
  capabilities: SyncDocumentType[];
  /** Network address (if direct connection) */
  address?: string;
}

/**
 * Sync operation
 */
export interface SyncOperation {
  /** Operation ID */
  id: string;
  /** Document type */
  documentType: SyncDocumentType;
  /** Document ID */
  documentId: string;
  /** Operation type */
  type: "insert" | "update" | "delete" | "merge";
  /** Operation data */
  data: unknown;
  /** Timestamp */
  timestamp: number;
  /** Peer that originated the operation */
  origin: string;
  /** Vector clock for ordering */
  vectorClock: Record<string, number>;
}

/**
 * Sync configuration
 */
export interface SyncConfig {
  /** Local peer ID */
  peerId: string;
  /** Peer display name */
  peerName: string;
  /** Device type */
  deviceType: "desktop" | "mobile" | "web" | "server";
  /** Sync server URL (for cloud sync) */
  serverUrl?: string;
  /** Enable local network discovery */
  enableLocalDiscovery: boolean;
  /** Enable cloud sync */
  enableCloudSync: boolean;
  /** Document types to sync */
  syncDocumentTypes: SyncDocumentType[];
  /** Sync interval in milliseconds */
  syncIntervalMs: number;
  /** Conflict resolution strategy */
  conflictStrategy: "last-write-wins" | "merge" | "manual";
  /** Encryption key for sync data */
  encryptionKey?: string;
}

/**
 * Sync session
 */
export interface SyncSession {
  /** Session ID */
  id: string;
  /** Connected peer */
  peer: SyncPeer;
  /** Connected documents */
  documents: SyncDocumentType[];
  /** Connection start time */
  startedAt: number;
  /** Last activity */
  lastActivity: number;
  /** Bytes transferred */
  bytesTransferred: number;
}

/**
 * Sync state
 */
export interface SyncState {
  /** Whether sync is enabled */
  enabled: boolean;
  /** Currently connected peers */
  connectedPeers: SyncPeer[];
  /** Active sync sessions */
  activeSessions: SyncSession[];
  /** Pending operations count */
  pendingOperations: number;
  /** Last sync timestamp */
  lastSyncAt: number | null;
  /** Sync errors */
  errors: SyncError[];
}

/**
 * Sync error
 */
export interface SyncError {
  /** Error timestamp */
  timestamp: number;
  /** Error message */
  message: string;
  /** Affected document type */
  documentType?: SyncDocumentType;
  /** Retry count */
  retryCount: number;
}

/**
 * Document sync status
 */
export interface DocumentSyncStatus {
  /** Document type */
  type: SyncDocumentType;
  /** Document ID */
  documentId: string;
  /** Local version */
  localVersion: number;
  /** Remote version */
  remoteVersion: number;
  /** Sync status */
  status: "synced" | "pending" | "conflict" | "error";
  /** Last sync timestamp */
  lastSyncAt: number | null;
  /** Pending changes count */
  pendingChanges: number;
}

/**
 * Conflict information
 */
export interface SyncConflict {
  /** Conflict ID */
  id: string;
  /** Document type */
  documentType: SyncDocumentType;
  /** Document ID */
  documentId: string;
  /** Local value */
  localValue: unknown;
  /** Remote value */
  remoteValue: unknown;
  /** Common ancestor (if available) */
  baseValue?: unknown;
  /** Conflict timestamp */
  timestamp: number;
  /** Involved peers */
  peers: string[];
}

/**
 * Sync event types
 */
export enum SyncEventType {
  PEER_CONNECTED = "peer_connected",
  PEER_DISCONNECTED = "peer_disconnected",
  DOCUMENT_SYNCED = "document_synced",
  CONFLICT_DETECTED = "conflict_detected",
  SYNC_ERROR = "sync_error",
  SYNC_COMPLETED = "sync_completed",
}

/**
 * Sync event
 */
export interface SyncEvent {
  /** Event type */
  type: SyncEventType;
  /** Event timestamp */
  timestamp: number;
  /** Event data */
  data: Record<string, unknown>;
}

/**
 * Sync provider interface
 */
export interface SyncProvider {
  /** Provider name */
  name: string;
  /** Connect to provider */
  connect(): Promise<void>;
  /** Disconnect from provider */
  disconnect(): Promise<void>;
  /** Broadcast operation to all peers */
  broadcast(operation: SyncOperation): Promise<void>;
  /** Send operation to specific peer */
  sendTo(peerId: string, operation: SyncOperation): Promise<void>;
  /** Get connected peers */
  getPeers(): Promise<SyncPeer[]>;
  /** Check if connected */
  isConnected(): boolean;
}

/**
 * CRDT document wrapper
 */
export interface CRDTDocument<T = unknown> {
  /** Document ID */
  id: string;
  /** Document type */
  type: SyncDocumentType;
  /** Current state */
  state: T;
  /** Apply remote operation */
  applyOperation(operation: SyncOperation): void;
  /** Generate local operation */
  generateOperation(type: string, data: unknown): SyncOperation;
  /** Get all operations since version */
  getOperationsSince(version: number): SyncOperation[];
  /** Serialize document */
  serialize(): Uint8Array;
  /** Deserialize document */
  deserialize(data: Uint8Array): void;
}

/**
 * Sync statistics
 */
export interface SyncStatistics {
  /** Total operations sent */
  operationsSent: number;
  /** Total operations received */
  operationsReceived: number;
  /** Total bytes sent */
  bytesSent: number;
  /** Total bytes received */
  bytesReceived: number;
  /** Conflicts resolved */
  conflictsResolved: number;
  /** Sync duration in milliseconds */
  syncDuration: number;
  /** Average sync latency */
  averageLatency: number;
}
