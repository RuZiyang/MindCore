/**
 * Cross-Platform Sync Engine
 *
 * Core implementation for real-time synchronization across devices.
 * Manages peer connections, document sync, and conflict resolution.
 */

import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import type { SyncDocument } from "./crdt.js";
import {
  SyncConfig,
  SyncPeer,
  SyncOperation,
  SyncState,
  SyncError,
  SyncConflict,
  SyncEvent,
  SyncEventType,
  SyncDocumentType,
  DocumentSyncStatus,
  SyncStatistics,
  SyncProvider,
} from "./types.js";

/**
 * Default sync configuration
 */
const DEFAULT_CONFIG: Partial<SyncConfig> = {
  enableLocalDiscovery: true,
  enableCloudSync: false,
  syncDocumentTypes: Object.values(SyncDocumentType),
  syncIntervalMs: 30000,
  conflictStrategy: "last-write-wins",
};

/**
 * Sync engine
 */
export class SyncEngine extends EventEmitter {
  private config: SyncConfig;
  private providers: Map<string, SyncProvider> = new Map();
  private documents: Map<string, SyncDocument<Record<string, unknown>>> = new Map();
  private peers: Map<string, SyncPeer> = new Map();
  private state: SyncState;
  private statistics: SyncStatistics;
  private syncTimer: NodeJS.Timeout | null = null;
  private pendingOperations: SyncOperation[] = [];
  private conflicts: Map<string, SyncConflict> = new Map();

  constructor(config: Partial<SyncConfig>) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config } as SyncConfig;
    this.state = {
      enabled: false,
      connectedPeers: [],
      activeSessions: [],
      pendingOperations: 0,
      lastSyncAt: null,
      errors: [],
    };
    this.statistics = {
      operationsSent: 0,
      operationsReceived: 0,
      bytesSent: 0,
      bytesReceived: 0,
      conflictsResolved: 0,
      syncDuration: 0,
      averageLatency: 0,
    };
  }

  /**
   * Initialize sync engine
   */
  async initialize(): Promise<void> {
    this.state.enabled = true;
    this.emitEvent(SyncEventType.SYNC_COMPLETED, { message: "Sync engine initialized" });
  }

  /**
   * Register a sync provider
   */
  registerProvider(provider: SyncProvider): void {
    this.providers.set(provider.name, provider);
  }

  /**
   * Connect to all providers
   */
  async connect(): Promise<void> {
    for (const provider of this.providers.values()) {
      try {
        await provider.connect();
      } catch (error) {
        this.addError(`Failed to connect to ${provider.name}: ${error}`);
      }
    }
    this.startPeriodicSync();
  }

  /**
   * Disconnect from all providers
   */
  async disconnect(): Promise<void> {
    this.stopPeriodicSync();
    for (const provider of this.providers.values()) {
      try {
        await provider.disconnect();
      } catch {
        // Ignore errors during disconnect
      }
    }
    this.peers.clear();
    this.updateConnectedPeers();
  }

  /**
   * Register a document for sync
   */
  registerDocument<T extends Record<string, unknown>>(document: SyncDocument<T>): void {
    this.documents.set(document.id, document as SyncDocument<Record<string, unknown>>);
  }

  /**
   * Unregister a document
   */
  unregisterDocument(documentId: string): void {
    this.documents.delete(documentId);
  }

  /**
   * Broadcast operation to all peers
   */
  async broadcastOperation(operation: SyncOperation): Promise<void> {
    this.pendingOperations.push(operation);
    this.state.pendingOperations = this.pendingOperations.length;

    for (const provider of this.providers.values()) {
      if (provider.isConnected()) {
        try {
          await provider.broadcast(operation);
          this.statistics.operationsSent++;
        } catch (error) {
          this.addError(`Broadcast failed: ${error}`);
        }
      }
    }
  }

  /**
   * Send operation to specific peer
   */
  async sendToPeer(peerId: string, operation: SyncOperation): Promise<void> {
    for (const provider of this.providers.values()) {
      if (provider.isConnected()) {
        try {
          await provider.sendTo(peerId, operation);
          this.statistics.operationsSent++;
        } catch (error) {
          this.addError(`Send to peer failed: ${error}`);
        }
      }
    }
  }

  /**
   * Receive operation from remote peer
   */
  async receiveOperation(operation: SyncOperation): Promise<void> {
    this.statistics.operationsReceived++;

    const document = this.documents.get(operation.documentId);
    if (!document) {
      // Document not found locally, could request it from peer
      return;
    }

    // Check for conflicts
    const conflict = this.detectConflict(document, operation);
    if (conflict) {
      this.conflicts.set(conflict.id, conflict);
      this.emitEvent(SyncEventType.CONFLICT_DETECTED, { conflict });

      // Resolve conflict based on strategy
      await this.resolveConflict(conflict, document, operation);
      return;
    }

    // Apply operation
    document.applyOperation(operation);
    this.emitEvent(SyncEventType.DOCUMENT_SYNCED, {
      documentId: operation.documentId,
      documentType: operation.documentType,
    });
  }

  /**
   * Get current sync state
   */
  getState(): SyncState {
    return { ...this.state };
  }

  /**
   * Get document sync status
   */
  getDocumentStatus(documentId: string): DocumentSyncStatus | null {
    const document = this.documents.get(documentId);
    if (!document) {
      return null;
    }

    return {
      type: document.type,
      documentId,
      localVersion: document.getVersion(),
      remoteVersion: document.getVersion(), // Would track separately in real implementation
      status: "synced",
      lastSyncAt: this.state.lastSyncAt,
      pendingChanges: 0,
    };
  }

  /**
   * Get all conflicts
   */
  getConflicts(): SyncConflict[] {
    return Array.from(this.conflicts.values());
  }

  /**
   * Resolve conflict manually
   */
  resolveConflictManually(conflictId: string, useLocal: boolean): void {
    const conflict = this.conflicts.get(conflictId);
    if (!conflict) {
      return;
    }

    const document = this.documents.get(conflict.documentId);
    if (!document) {
      return;
    }

    if (useLocal) {
      // Keep local value
      this.conflicts.delete(conflictId);
    } else {
      // Apply remote value
      document.applyOperation({
        id: randomUUID(),
        documentType: conflict.documentType,
        documentId: conflict.documentId,
        type: "update",
        data: conflict.remoteValue,
        timestamp: Date.now(),
        origin: "manual",
        vectorClock: {},
      });
      this.conflicts.delete(conflictId);
    }

    this.statistics.conflictsResolved++;
  }

  /**
   * Get sync statistics
   */
  getStatistics(): SyncStatistics {
    return { ...this.statistics };
  }

  /**
   * Get connected peers
   */
  getPeers(): SyncPeer[] {
    return Array.from(this.peers.values());
  }

  /**
   * Add a peer
   */
  addPeer(peer: SyncPeer): void {
    this.peers.set(peer.id, peer);
    this.updateConnectedPeers();
    this.emitEvent(SyncEventType.PEER_CONNECTED, { peer });
  }

  /**
   * Remove a peer
   */
  removePeer(peerId: string): void {
    this.peers.delete(peerId);
    this.updateConnectedPeers();
    this.emitEvent(SyncEventType.PEER_DISCONNECTED, { peerId });
  }

  /**
   * Force sync now
   */
  async forceSync(): Promise<void> {
    const startTime = Date.now();

    // Sync all documents
    for (const document of this.documents.values()) {
      const operation = document.generateOperation("merge", document.getState());
      await this.broadcastOperation(operation);
    }

    this.state.lastSyncAt = Date.now();
    this.statistics.syncDuration += Date.now() - startTime;
    this.emitEvent(SyncEventType.SYNC_COMPLETED, {
      documentsSynced: this.documents.size,
    });
  }

  /**
   * Dispose and cleanup
   */
  async dispose(): Promise<void> {
    await this.disconnect();
    this.removeAllListeners();
    this.documents.clear();
    this.peers.clear();
    this.conflicts.clear();
  }

  /**
   * Detect conflict between local document and remote operation
   */
  private detectConflict(
    document: SyncDocument<Record<string, unknown>>,
    operation: SyncOperation,
  ): SyncConflict | null {
    // Simple conflict detection based on version
    // In a real implementation, would use vector clocks more sophisticatedly
    if (document.getVersion() > 0 && operation.type === "update") {
      // Check if we're modifying the same keys
      const localState = document.getState();
      const remoteData = operation.data as Record<string, unknown>;

      const conflictingKeys: string[] = [];
      for (const key of Object.keys(remoteData)) {
        if (key in localState && localState[key] !== remoteData[key]) {
          conflictingKeys.push(key);
        }
      }

      if (conflictingKeys.length > 0) {
        return {
          id: randomUUID(),
          documentType: operation.documentType,
          documentId: operation.documentId,
          localValue: localState,
          remoteValue: remoteData,
          timestamp: Date.now(),
          peers: [this.config.peerId, operation.origin],
        };
      }
    }

    return null;
  }

  /**
   * Resolve conflict automatically based on strategy
   */
  private async resolveConflict(
    conflict: SyncConflict,
    document: SyncDocument<Record<string, unknown>>,
    operation: SyncOperation,
  ): Promise<void> {
    switch (this.config.conflictStrategy) {
      case "last-write-wins":
        // Use the operation with the later timestamp
        if (operation.timestamp > Date.now()) {
          document.applyOperation(operation);
        }
        this.conflicts.delete(conflict.id);
        this.statistics.conflictsResolved++;
        break;

      case "merge":
        // Merge the values
        const merged = { ...conflict.localValue, ...conflict.remoteValue };
        document.applyOperation({
          id: randomUUID(),
          documentType: conflict.documentType,
          documentId: conflict.documentId,
          type: "merge",
          data: merged,
          timestamp: Date.now(),
          origin: this.config.peerId,
          vectorClock: {},
        });
        this.conflicts.delete(conflict.id);
        this.statistics.conflictsResolved++;
        break;

      case "manual":
        // Keep conflict for manual resolution
        break;
    }
  }

  /**
   * Update connected peers list in state
   */
  private updateConnectedPeers(): void {
    this.state.connectedPeers = Array.from(this.peers.values());
  }

  /**
   * Add error to state
   */
  private addError(message: string, documentType?: SyncDocumentType): void {
    const error: SyncError = {
      timestamp: Date.now(),
      message,
      documentType,
      retryCount: 0,
    };
    this.state.errors.push(error);
    this.emitEvent(SyncEventType.SYNC_ERROR, { error });
  }

  /**
   * Start periodic sync
   */
  private startPeriodicSync(): void {
    if (this.syncTimer) {
      return;
    }

    this.syncTimer = setInterval(async () => {
      if (this.state.enabled) {
        await this.forceSync();
      }
    }, this.config.syncIntervalMs);
  }

  /**
   * Stop periodic sync
   */
  private stopPeriodicSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * Emit sync event
   */
  private emitEvent(type: SyncEventType, data: Record<string, unknown>): void {
    const event: SyncEvent = {
      type,
      timestamp: Date.now(),
      data,
    };
    this.emit("sync", event);
  }
}
