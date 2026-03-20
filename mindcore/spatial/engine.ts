/**
 * MindCore Spatial Awareness Engine - Main Engine
 * Feature 1: Spatial Awareness Topology Engine - Orchestrator
 *
 * Coordinates all monitors and provides unified API
 */

import { hostname, platform, userInfo } from "node:os";
import { cwd } from "node:process";
import type { DataBank } from "../databank/store.js";
import type { SpatialEventBus } from "./events.js";
import type { EnvironmentalGraph } from "./graph.js";
import { FileSystemMonitor } from "./monitors/fs.js";
import { NetworkMonitor } from "./monitors/network.js";
import { ProcessMonitor } from "./monitors/process.js";
import type {
  SpatialConfig,
  SpatialContext,
  LocationEntity,
  ISpatialEngine,
  Entity,
  EntityType,
  GraphQuery,
  GraphResult,
} from "./types.js";

/** Default configuration */
const DEFAULT_CONFIG: SpatialConfig = {
  enableLocation: true,
  historyRetention: 24 * 60 * 60 * 1000, // 24 hours
  filesystem: {
    watchPaths: [cwd(), userInfo().homedir],
    ignorePatterns: ["node_modules/**", ".git/**", "*.tmp", ".DS_Store", "Thumbs.db"],
    followSymlinks: false,
    pollingInterval: 0,
  },
  process: {
    scanInterval: 5000,
    trackProcesses: [],
    ignoreSystem: true,
  },
  network: {
    enableMdns: true,
    enableArp: false,
    scanInterval: 30000,
  },
};

/** Spatial engine implementation */
export class SpatialEngine implements ISpatialEngine {
  readonly events: SpatialEventBus;
  readonly graph: EnvironmentalGraph;

  private config: SpatialConfig;
  private dataBank: DataBank;
  private fsMonitor: FileSystemMonitor;
  private processMonitor: ProcessMonitor;
  private networkMonitor: NetworkMonitor;
  private isRunning = false;
  private currentLocation?: LocationEntity;

  constructor(
    dataBank: DataBank,
    eventBus: SpatialEventBus,
    graph: EnvironmentalGraph,
    config?: Partial<SpatialConfig>,
  ) {
    this.dataBank = dataBank;
    this.events = eventBus;
    this.graph = graph;
    this.config = { ...DEFAULT_CONFIG, ...config };

    // Initialize monitors
    this.fsMonitor = new FileSystemMonitor(this.events, this.graph, this.config.filesystem);

    this.processMonitor = new ProcessMonitor(this.events, this.graph, this.config.process);

    this.networkMonitor = new NetworkMonitor(this.events, this.graph, this.config.network);

    // Set up event persistence
    this.setupEventPersistence();
  }

  /**
   * Start all monitors
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    // Load persisted location
    await this.loadLocation();

    // Start monitors
    await this.fsMonitor.start();
    await this.processMonitor.start();
    await this.networkMonitor.start();

    // Add this device to graph
    this.addThisDevice();

    this.isRunning = true;
  }

  /**
   * Stop all monitors
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    await this.fsMonitor.stop();
    await this.processMonitor.stop();
    await this.networkMonitor.stop();

    this.isRunning = false;
  }

  /**
   * Get current environmental context
   */
  async getCurrentContext(): Promise<SpatialContext> {
    const activeFiles = this.getRecentFiles(10);
    const activeApps = this.processMonitor.getProcesses().slice(0, 10);
    const networks = this.networkMonitor.getNetworks();
    const devices = this.networkMonitor.getDevices();

    return {
      timestamp: Date.now(),
      location: this.currentLocation,
      networks,
      activeApplications: activeApps,
      activeFiles,
      nearbyDevices: devices,
      currentDirectory: cwd(),
      desktopEnvironment: this.detectDesktopEnvironment(),
    };
  }

  /**
   * Query the environmental graph
   */
  queryGraph(fromId: string, options?: GraphQuery): GraphResult[] {
    return this.graph.query(fromId, options);
  }

  /**
   * Get entity by ID
   */
  getEntity(id: string): Entity | undefined {
    return this.graph.getEntity(id);
  }

  /**
   * Search entities
   */
  searchEntities(query: string, type?: EntityType): Entity[] {
    return this.graph.searchByName(query, type);
  }

  /**
   * Set current location manually
   */
  setLocation(location: Partial<LocationEntity>): void {
    this.currentLocation = {
      id: "location:current",
      type: "location",
      name: location.name ?? location.location ?? "Unknown",
      location: location.location ?? "Unknown",
      floor: location.floor,
      room: location.room,
      coordinates: location.coordinates,
      confidence: location.confidence ?? 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: location.metadata ?? {},
    };

    // Persist location
    this.dataBank.put("spatial", "current-location", this.currentLocation).catch((err) => {
      console.error("Failed to persist location:", err);
    });

    // Emit event
    this.events.emitEvent({
      type: "location:change",
      location: this.currentLocation,
    });
  }

  /**
   * Get recent files from graph
   */
  private getRecentFiles(limit: number) {
    const files = this.graph.findByType("file") as import("./types.js").FileEntity[];
    return files.toSorted((a, b) => b.modifiedAt - a.modifiedAt).slice(0, limit);
  }

  /**
   * Detect desktop environment
   */
  private detectDesktopEnvironment(): string | undefined {
    const env = process.env;

    if (env.XDG_CURRENT_DESKTOP) {
      return env.XDG_CURRENT_DESKTOP;
    }

    if (env.DE) {
      return env.DE;
    }

    if (platform() === "darwin") {
      return "macOS";
    }

    if (platform() === "win32") {
      return "Windows";
    }

    return undefined;
  }

  /**
   * Add this device to the graph
   */
  private addThisDevice(): void {
    const deviceId = `device:${hostname()}`;

    this.graph.addEntity({
      id: deviceId,
      type: "device",
      name: hostname(),
      hostname: hostname(),
      discoveredVia: "manual",
      lastSeenAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: {
        platform: platform(),
        user: userInfo().username,
        isLocalDevice: true,
      },
    } as import("./types.js").DeviceEntity);

    // Create relationship to location if known
    if (this.currentLocation) {
      this.graph.addRelationship({
        from: deviceId,
        to: this.currentLocation.id,
        type: "located_at",
        weight: 1,
        createdAt: Date.now(),
      });
    }
  }

  /**
   * Load persisted location from DataBank
   */
  private async loadLocation(): Promise<void> {
    try {
      const location = await this.dataBank.get<LocationEntity>("spatial", "current-location");
      if (location) {
        this.currentLocation = location;
      }
    } catch {
      // No persisted location
    }
  }

  /**
   * Set up event persistence to DataBank
   */
  private setupEventPersistence(): void {
    // Persist important events to DataBank for behavior analysis
    this.events.on("*", (event) => {
      // Only persist certain event types
      const persistTypes = ["file:create", "file:delete", "process:start", "process:end"];

      if (persistTypes.includes(event.type)) {
        const key = `event:${event.type}:${Date.now()}`;
        this.dataBank.put("spatial", key, event).catch(() => {
          // Silently fail - events are not critical
        });
      }
    });
  }

  /**
   * Check if engine is running
   */
  isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Get monitor status
   */
  getStatus(): {
    fs: boolean;
    process: boolean;
    network: boolean;
    entities: number;
    relationships: number;
  } {
    return {
      fs: this.fsMonitor.isActive(),
      process: this.processMonitor.isActive(),
      network: this.networkMonitor.isActive(),
      entities: this.graph.getEntityCount(),
      relationships: this.graph.getRelationshipCount(),
    };
  }
}
