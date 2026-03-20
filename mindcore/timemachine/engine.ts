/**
 * TimeMachine + Cloud Recycle Bin Engine
 *
 * Core implementation for file versioning, snapshots, and recovery.
 * Provides automatic snapshots, manual checkpoints, and cloud recycle bin.
 */

import { createHash, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import {
  readdir,
  stat,
  readFile,
  writeFile,
  mkdir,
  copyFile,
  unlink,
  access,
  rmdir,
} from "node:fs/promises";
import { join, relative, dirname, basename } from "node:path";
import type { ContentStorage } from "./storage.js";
import {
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
  TimeMachineEvent,
  TimeMachineEventType,
} from "./types.js";

/**
 * Default configuration
 */
const DEFAULT_CONFIG: TimeMachineConfig = {
  autoSnapshot: true,
  snapshotIntervalMinutes: 60,
  maxSnapshots: 50,
  includePaths: [],
  excludePaths: ["node_modules", ".git", "*.tmp", ".DS_Store"],
  storagePath: "./timemachine",
  compressionEnabled: true,
  compressionLevel: 6,
  recycleBinRetentionDays: 30,
  maxRecycleBinSizeMb: 1024,
};

/**
 * TimeMachine engine
 */
export class TimeMachineEngine extends EventEmitter {
  private config: TimeMachineConfig;
  private storage: ContentStorage;
  private snapshots: Map<string, Snapshot> = new Map();
  private recycleBin: Map<string, RecycleBinItem> = new Map();
  private snapshotTimer: NodeJS.Timeout | null = null;
  private syncStatus: SyncStatus = {
    lastSyncAt: null,
    isSyncing: false,
    pendingUploads: 0,
    pendingDownloads: 0,
    errors: [],
  };

  constructor(config: Partial<TimeMachineConfig>, storage: ContentStorage) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.storage = storage;
  }

  /**
   * Initialize TimeMachine
   */
  async initialize(): Promise<void> {
    await this.storage.initialize();
    await this.loadMetadata();

    if (this.config.autoSnapshot) {
      this.startAutoSnapshot();
    }

    this.emit("ready");
  }

  /**
   * Create a snapshot
   */
  async createSnapshot(
    type: SnapshotType = SnapshotType.MANUAL,
    options: {
      paths?: string[];
      tags?: string[];
      notes?: string;
    } = {},
  ): Promise<Snapshot> {
    const paths = options.paths ?? this.config.includePaths;
    const snapshotId = randomUUID();
    const timestamp = Date.now();

    const files: SnapshotFile[] = [];
    let totalSize = 0;

    // Collect files from all paths
    for (const basePath of paths) {
      try {
        const pathFiles = await this.collectFiles(basePath);
        for (const fileInfo of pathFiles) {
          // Store file content
          const { hash, size } = await this.storage.storeFile(fileInfo.path, {
            compress: this.config.compressionEnabled,
          });

          files.push({
            path: relative(basePath, fileInfo.path),
            hash,
            size,
            mtime: fileInfo.mtime,
            mode: fileInfo.mode,
            storageKey: hash,
          });

          totalSize += size;
        }
      } catch (error) {
        this.emit("error", { path: basePath, error });
      }
    }

    const snapshot: Snapshot = {
      id: snapshotId,
      timestamp,
      type,
      files,
      totalSize,
      tags: options.tags ?? [],
      notes: options.notes,
    };

    this.snapshots.set(snapshotId, snapshot);
    await this.saveMetadata();

    // Enforce max snapshots limit
    await this.enforceSnapshotLimit();

    this.emitEvent(TimeMachineEventType.SNAPSHOT_CREATED, { snapshot });

    return snapshot;
  }

  /**
   * List all snapshots
   */
  async listSnapshots(options: { type?: SnapshotType; tags?: string[] } = {}): Promise<Snapshot[]> {
    let snapshots = Array.from(this.snapshots.values());

    if (options.type) {
      snapshots = snapshots.filter((s) => s.type === options.type);
    }

    if (options.tags && options.tags.length > 0) {
      snapshots = snapshots.filter((s) => options.tags!.some((tag) => s.tags.includes(tag)));
    }

    // Sort by timestamp descending
    return snapshots.toSorted((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get snapshot by ID
   */
  async getSnapshot(id: string): Promise<Snapshot | null> {
    return this.snapshots.get(id) ?? null;
  }

  /**
   * Delete a snapshot
   */
  async deleteSnapshot(id: string): Promise<void> {
    const snapshot = this.snapshots.get(id);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${id}`);
    }

    // Release storage references
    for (const file of snapshot.files) {
      await this.storage.release(file.storageKey);
    }

    this.snapshots.delete(id);
    await this.saveMetadata();

    this.emitEvent(TimeMachineEventType.SNAPSHOT_DELETED, { snapshotId: id });
  }

  /**
   * Restore from snapshot
   */
  async restoreSnapshot(
    snapshotId: string,
    options: Partial<RecoveryOptions> = {},
  ): Promise<{ restored: string[]; failed: string[] }> {
    const snapshot = this.snapshots.get(snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${snapshotId}`);
    }

    const opts: RecoveryOptions = {
      targetPath: ".",
      overwrite: false,
      restorePermissions: true,
      createDirs: true,
      ...options,
    };

    const restored: string[] = [];
    const failed: string[] = [];

    for (const file of snapshot.files) {
      try {
        const targetPath = join(opts.targetPath, file.path);

        // Check if file exists
        if (!opts.overwrite) {
          try {
            await access(targetPath);
            failed.push(file.path);
            continue;
          } catch {
            // File doesn't exist, proceed
          }
        }

        // Create directories
        if (opts.createDirs) {
          await mkdir(dirname(targetPath), { recursive: true });
        }

        // Restore file
        await this.storage.retrieveFile(file.storageKey, targetPath);

        // Restore permissions
        if (opts.restorePermissions) {
          // Note: Permission restoration would require platform-specific code
        }

        restored.push(file.path);
      } catch (error) {
        failed.push(file.path);
        this.emit("error", { file: file.path, error });
      }
    }

    this.emitEvent(TimeMachineEventType.FILE_RESTORED, {
      snapshotId,
      restoredCount: restored.length,
    });

    return { restored, failed };
  }

  /**
   * Compare two snapshots
   */
  async compareSnapshots(snapshotId1: string, snapshotId2: string): Promise<SnapshotComparison> {
    const s1 = this.snapshots.get(snapshotId1);
    const s2 = this.snapshots.get(snapshotId2);

    if (!s1 || !s2) {
      throw new Error("Snapshot not found");
    }

    const files1 = new Map(s1.files.map((f) => [f.path, f]));
    const files2 = new Map(s2.files.map((f) => [f.path, f]));

    const added: string[] = [];
    const modified: string[] = [];
    const deleted: string[] = [];
    const unchanged: string[] = [];

    // Find added and modified files
    for (const [path, file2] of files2) {
      const file1 = files1.get(path);
      if (!file1) {
        added.push(path);
      } else if (file1.hash !== file2.hash) {
        modified.push(path);
      } else {
        unchanged.push(path);
      }
    }

    // Find deleted files
    for (const path of files1.keys()) {
      if (!files2.has(path)) {
        deleted.push(path);
      }
    }

    return { added, modified, deleted, unchanged };
  }

  /**
   * Move file to recycle bin
   */
  async moveToRecycleBin(filePath: string, source: string = "unknown"): Promise<RecycleBinItem> {
    const stats = await stat(filePath);
    const fileName = basename(filePath);

    const metadata: FileMetadata = {
      name: fileName,
      size: stats.size,
      mtime: stats.mtime.getTime(),
      mimeType: "application/octet-stream", // Could be improved with mime detection
      mode: stats.mode,
    };

    // Store file in recycle bin storage
    const storageId = randomUUID();
    const storagePath = join(this.config.storagePath, "recyclebin", storageId);
    await mkdir(dirname(storagePath), { recursive: true });
    await copyFile(filePath, storagePath);

    const item: RecycleBinItem = {
      id: storageId,
      originalPath: filePath,
      deletedAt: Date.now(),
      expiresAt: Date.now() + this.config.recycleBinRetentionDays * 24 * 60 * 60 * 1000,
      metadata,
      storagePath,
      source,
    };

    this.recycleBin.set(storageId, item);
    await this.saveMetadata();

    // Delete original file
    await unlink(filePath);

    this.emitEvent(TimeMachineEventType.ITEM_DELETED, { item });

    return item;
  }

  /**
   * Restore from recycle bin
   */
  async restoreFromRecycleBin(itemId: string, targetPath?: string): Promise<void> {
    const item = this.recycleBin.get(itemId);
    if (!item) {
      throw new Error(`Item not found in recycle bin: ${itemId}`);
    }

    const restorePath = targetPath ?? item.originalPath;
    await mkdir(dirname(restorePath), { recursive: true });
    await copyFile(item.storagePath, restorePath);

    // Clean up
    await unlink(item.storagePath);
    this.recycleBin.delete(itemId);
    await this.saveMetadata();

    this.emitEvent(TimeMachineEventType.ITEM_RESTORED, { itemId, restorePath });
  }

  /**
   * List recycle bin items
   */
  async listRecycleBin(): Promise<RecycleBinItem[]> {
    return Array.from(this.recycleBin.values()).toSorted((a, b) => b.deletedAt - a.deletedAt);
  }

  /**
   * Permanently delete from recycle bin
   */
  async permanentlyDelete(itemId: string): Promise<void> {
    const item = this.recycleBin.get(itemId);
    if (!item) {
      throw new Error(`Item not found in recycle bin: ${itemId}`);
    }

    await unlink(item.storagePath);
    this.recycleBin.delete(itemId);
    await this.saveMetadata();
  }

  /**
   * Empty recycle bin
   */
  async emptyRecycleBin(): Promise<number> {
    const items = Array.from(this.recycleBin.values());
    for (const item of items) {
      try {
        await unlink(item.storagePath);
      } catch {
        // Ignore errors
      }
    }

    const count = this.recycleBin.size;
    this.recycleBin.clear();
    await this.saveMetadata();

    return count;
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<StorageStats> {
    const storageStats = await this.storage.getStats();

    let recycleBinUsed = 0;
    for (const item of this.recycleBin.values()) {
      recycleBinUsed += item.metadata.size;
    }

    let snapshotsUsed = 0;
    for (const snapshot of this.snapshots.values()) {
      snapshotsUsed += snapshot.totalSize;
    }

    return {
      totalUsed: storageStats.totalSize + recycleBinUsed,
      snapshotsUsed,
      recycleBinUsed,
      dedupSavings: storageStats.dedupSavings,
      snapshotCount: this.snapshots.size,
      recycleBinCount: this.recycleBin.size,
    };
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<SyncStatus> {
    return { ...this.syncStatus };
  }

  /**
   * Start automatic snapshots
   */
  startAutoSnapshot(): void {
    if (this.snapshotTimer) {
      return;
    }

    const interval = this.config.snapshotIntervalMinutes * 60 * 1000;
    this.snapshotTimer = setInterval(async () => {
      try {
        await this.createSnapshot(SnapshotType.AUTO);
      } catch (error) {
        this.emit("error", { type: "auto_snapshot", error });
      }
    }, interval);
  }

  /**
   * Stop automatic snapshots
   */
  stopAutoSnapshot(): void {
    if (this.snapshotTimer) {
      clearInterval(this.snapshotTimer);
      this.snapshotTimer = null;
    }
  }

  /**
   * Dispose and cleanup
   */
  async dispose(): Promise<void> {
    this.stopAutoSnapshot();
    this.removeAllListeners();
  }

  /**
   * Collect files from a path
   */
  private async collectFiles(basePath: string): Promise<
    Array<{
      path: string;
      mtime: number;
      mode: number;
    }>
  > {
    const files: Array<{ path: string; mtime: number; mode: number }> = [];

    async function traverse(currentPath: string) {
      try {
        const entries = await readdir(currentPath, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = join(currentPath, entry.name);

          // Check exclude patterns
          if (this.shouldExclude(entry.name)) {
            continue;
          }

          if (entry.isDirectory()) {
            await traverse.call(this, fullPath);
          } else if (entry.isFile()) {
            const stats = await stat(fullPath);
            files.push({
              path: fullPath,
              mtime: stats.mtime.getTime(),
              mode: stats.mode,
            });
          }
        }
      } catch {
        // Ignore permission errors
      }
    }

    await traverse.call(this, basePath);
    return files;
  }

  /**
   * Check if file should be excluded
   */
  private shouldExclude(fileName: string): boolean {
    return this.config.excludePaths.some((pattern) => {
      if (pattern.includes("*")) {
        const regex = new RegExp(pattern.replace(/\*/g, ".*"));
        return regex.test(fileName);
      }
      return fileName === pattern;
    });
  }

  /**
   * Enforce maximum snapshot limit
   */
  private async enforceSnapshotLimit(): Promise<void> {
    const snapshots = Array.from(this.snapshots.values()).toSorted(
      (a, b) => a.timestamp - b.timestamp,
    );

    while (snapshots.length > this.config.maxSnapshots) {
      const oldest = snapshots.shift();
      if (oldest) {
        await this.deleteSnapshot(oldest.id);
      }
    }
  }

  /**
   * Load metadata from disk
   */
  private async loadMetadata(): Promise<void> {
    try {
      const metadataPath = join(this.config.storagePath, "metadata.json");
      const data = await readFile(metadataPath, "utf-8");
      const metadata = JSON.parse(data);

      if (metadata.snapshots) {
        for (const snapshot of metadata.snapshots) {
          this.snapshots.set(snapshot.id, snapshot);
        }
      }

      if (metadata.recycleBin) {
        for (const item of metadata.recycleBin) {
          this.recycleBin.set(item.id, item);
        }
      }
    } catch {
      // No metadata yet
    }
  }

  /**
   * Save metadata to disk
   */
  private async saveMetadata(): Promise<void> {
    const metadataPath = join(this.config.storagePath, "metadata.json");
    const metadata = {
      snapshots: Array.from(this.snapshots.values()),
      recycleBin: Array.from(this.recycleBin.values()),
      config: this.config,
    };

    await mkdir(dirname(metadataPath), { recursive: true });
    await writeFile(metadataPath, JSON.stringify(metadata, null, 2));
  }

  /**
   * Emit TimeMachine event
   */
  private emitEvent(type: TimeMachineEventType, data: Record<string, unknown>): void {
    const event: TimeMachineEvent = {
      type,
      timestamp: Date.now(),
      data,
    };
    this.emit("timemachine", event);
  }
}
