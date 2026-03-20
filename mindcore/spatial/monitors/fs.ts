/**
 * MindCore Spatial Awareness Engine - File System Monitor
 * Feature 1: Spatial Awareness Topology Engine - File System Monitoring
 *
 * Uses chokidar (already in OpenClaw dependencies) for file watching
 */

import { statSync } from "node:fs";
import { resolve, basename, dirname, extname } from "node:path";
import type { FSWatcher } from "chokidar";
import type { SpatialEventBus } from "../events.js";
import type { EnvironmentalGraph } from "../graph.js";
import type { FileSystemConfig, FileSystemEvent, FileEntity, FolderEntity } from "../types.js";

/** Default configuration */
const DEFAULT_CONFIG: FileSystemConfig = {
  watchPaths: [process.cwd()],
  ignorePatterns: ["node_modules/**", ".git/**", "*.tmp", ".DS_Store"],
  followSymlinks: false,
  pollingInterval: 0, // Use native watching by default
};

/** File system monitor */
export class FileSystemMonitor {
  private config: FileSystemConfig;
  private eventBus: SpatialEventBus;
  private graph: EnvironmentalGraph;
  private watcher: FSWatcher | null = null;
  private isRunning = false;

  constructor(
    eventBus: SpatialEventBus,
    graph: EnvironmentalGraph,
    config?: Partial<FileSystemConfig>,
  ) {
    this.eventBus = eventBus;
    this.graph = graph;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Start file system monitoring
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    // Dynamic import chokidar to avoid loading if not needed
    const { watch } = await import("chokidar");

    this.watcher = watch(this.config.watchPaths, {
      ignored: this.config.ignorePatterns,
      followSymlinks: this.config.followSymlinks,
      usePolling: this.config.pollingInterval > 0,
      interval: this.config.pollingInterval,
      ignoreInitial: false,
      persistent: true,
    });

    // Set up event handlers
    this.watcher.on("add", (path) => this.handleFileCreate(path));
    this.watcher.on("change", (path) => this.handleFileChange(path));
    this.watcher.on("unlink", (path) => this.handleFileDelete(path));
    this.watcher.on("addDir", (path) => this.handleFolderCreate(path));
    this.watcher.on("unlinkDir", (path) => this.handleFolderDelete(path));
    this.watcher.on("error", (error) => console.error("FS watcher error:", error));

    this.isRunning = true;
  }

  /**
   * Stop file system monitoring
   */
  async stop(): Promise<void> {
    if (!this.isRunning || !this.watcher) {
      return;
    }

    await this.watcher.close();
    this.watcher = null;
    this.isRunning = false;
  }

  /**
   * Handle file creation
   */
  private handleFileCreate(path: string): void {
    const entity = this.createFileEntity(path);
    if (!entity) {
      return;
    }

    // Add to graph
    this.graph.addEntity(entity);

    // Create relationship to parent folder
    const parentId = `folder:${resolve(dirname(path))}`;
    if (this.graph.getEntity(parentId)) {
      this.graph.addRelationship({
        from: parentId,
        to: entity.id,
        type: "contains",
        weight: 1,
        createdAt: Date.now(),
      });
    }

    // Emit event
    const event: FileSystemEvent = {
      type: "file:create",
      path,
      entityId: entity.id,
      stats: {
        size: entity.size,
        modifiedAt: entity.modifiedAt,
        mimeType: entity.mimeType,
      },
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Handle file change
   */
  private handleFileChange(path: string): void {
    const entityId = `file:${resolve(path)}`;
    const existing = this.graph.getEntity(entityId) as FileEntity | undefined;

    if (existing) {
      // Update entity
      const updated: FileEntity = {
        ...existing,
        updatedAt: Date.now(),
        modifiedAt: Date.now(),
      };
      this.graph.addEntity(updated);
    }

    // Emit event
    const event: FileSystemEvent = {
      type: "file:change",
      path,
      entityId: entityId,
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Handle file deletion
   */
  private handleFileDelete(path: string): void {
    const entityId = `file:${resolve(path)}`;

    // Remove from graph
    this.graph.removeEntity(entityId);

    // Emit event
    const event: FileSystemEvent = {
      type: "file:delete",
      path,
      entityId: entityId,
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Handle folder creation
   */
  private handleFolderCreate(path: string): void {
    const entity = this.createFolderEntity(path);
    if (!entity) {
      return;
    }

    // Add to graph
    this.graph.addEntity(entity);

    // Create relationship to parent
    const parentPath = resolve(dirname(path));
    if (parentPath !== resolve(path)) {
      const parentId = `folder:${parentPath}`;
      if (this.graph.getEntity(parentId)) {
        this.graph.addRelationship({
          from: parentId,
          to: entity.id,
          type: "contains",
          weight: 1,
          createdAt: Date.now(),
        });
      }
    }
  }

  /**
   * Handle folder deletion
   */
  private handleFolderDelete(path: string): void {
    const entityId = `folder:${resolve(path)}`;
    this.graph.removeEntity(entityId);
  }

  /**
   * Create file entity from path
   */
  private createFileEntity(path: string): FileEntity | null {
    try {
      const stats = statSync(path);
      const resolvedPath = resolve(path);

      return {
        id: `file:${resolvedPath}`,
        type: "file",
        name: basename(path),
        path: resolvedPath,
        size: stats.size,
        mimeType: this.getMimeType(path),
        modifiedAt: stats.mtimeMs,
        parentId: `folder:${resolve(dirname(path))}`,
        createdAt: stats.birthtimeMs,
        updatedAt: Date.now(),
        metadata: {
          mode: stats.mode,
          isSymbolicLink: stats.isSymbolicLink(),
        },
      };
    } catch {
      return null;
    }
  }

  /**
   * Create folder entity from path
   */
  private createFolderEntity(path: string): FolderEntity | null {
    try {
      const stats = statSync(path);
      const resolvedPath = resolve(path);
      const parentPath = resolve(dirname(path));

      return {
        id: `folder:${resolvedPath}`,
        type: "folder",
        name: basename(path) || resolvedPath, // Handle root
        path: resolvedPath,
        parentId: parentPath !== resolvedPath ? `folder:${parentPath}` : null,
        childCount: 0, // Will be updated dynamically
        createdAt: stats.birthtimeMs,
        updatedAt: Date.now(),
        metadata: {
          mode: stats.mode,
        },
      };
    } catch {
      return null;
    }
  }

  /**
   * Get MIME type from file extension
   */
  private getMimeType(path: string): string {
    const ext = extname(path).toLowerCase();
    const mimeTypes: Record<string, string> = {
      ".txt": "text/plain",
      ".md": "text/markdown",
      ".json": "application/json",
      ".js": "application/javascript",
      ".ts": "application/typescript",
      ".html": "text/html",
      ".css": "text/css",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".pdf": "application/pdf",
      ".doc": "application/msword",
      ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
    return mimeTypes[ext] || "application/octet-stream";
  }

  /**
   * Check if monitor is running
   */
  isActive(): boolean {
    return this.isRunning;
  }
}
