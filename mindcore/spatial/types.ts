/**
 * MindCore Spatial Awareness Engine - Type Definitions
 * Feature 1: Spatial Awareness Topology Engine - Environmental Brain
 */

import type { EventEmitter } from "node:events";

// ============================================================================
// Entity Types
// ============================================================================

/** Base entity type in the environmental graph */
export type EntityType =
  | "device" // Physical devices (computers, phones, printers)
  | "file" // Files and documents
  | "folder" // Directories
  | "application" // Running applications/processes
  | "network" // Network interfaces and connections
  | "service" // Network services (mDNS, UPnP)
  | "location" // Physical locations
  | "user"; // User presence

/** Base entity interface */
export interface Entity {
  /** Unique identifier (e.g., 'file:/path/to/file') */
  id: string;
  /** Entity type */
  type: EntityType;
  /** Human-readable name */
  name: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last update timestamp */
  updatedAt: number;
  /** Additional metadata */
  metadata: Record<string, unknown>;
}

/** File entity */
export interface FileEntity extends Entity {
  type: "file";
  /** Absolute path */
  path: string;
  /** File size in bytes */
  size: number;
  /** MIME type */
  mimeType: string;
  /** Last modified time */
  modifiedAt: number;
  /** Parent folder ID */
  parentId: string;
}

/** Folder entity */
export interface FolderEntity extends Entity {
  type: "folder";
  /** Absolute path */
  path: string;
  /** Parent folder ID (null for root) */
  parentId: string | null;
  /** Child count */
  childCount: number;
}

/** Application/Process entity */
export interface ApplicationEntity extends Entity {
  type: "application";
  /** Process ID */
  pid: number;
  /** Executable path */
  executable: string;
  /** Command line arguments */
  args: string[];
  /** CPU usage percentage */
  cpu?: number;
  /** Memory usage in bytes */
  memory?: number;
  /** Start time */
  startedAt: number;
}

/** Network device entity */
export interface DeviceEntity extends Entity {
  type: "device";
  /** MAC address */
  macAddress?: string;
  /** IP address */
  ipAddress?: string;
  /** Hostname */
  hostname?: string;
  /** Device vendor/manufacturer */
  vendor?: string;
  /** Discovery method */
  discoveredVia: "arp" | "mdns" | "ssdp" | "manual";
  /** Last seen timestamp */
  lastSeenAt: number;
}

/** Network interface entity */
export interface NetworkEntity extends Entity {
  type: "network";
  /** Interface name (e.g., 'en0', 'wlan0') */
  interface: string;
  /** IP address */
  ipAddress: string;
  /** Subnet mask */
  subnetMask: string;
  /** Is connected */
  isConnected: boolean;
  /** Is WiFi */
  isWifi: boolean;
  /** SSID (for WiFi) */
  ssid?: string;
}

/** Location entity */
export interface LocationEntity extends Entity {
  type: "location";
  /** Location name (e.g., 'Office', 'Home') */
  location: string;
  /** Floor number */
  floor?: number;
  /** Room identifier */
  room?: string;
  /** Geographic coordinates (if available) */
  coordinates?: { lat: number; lng: number };
  /** Confidence level (0-1) */
  confidence: number;
}

// ============================================================================
// Relationship Types
// ============================================================================

/** Relationship type between entities */
export type RelationshipType =
  | "contains" // Folder contains file
  | "runs_on" // App runs on device
  | "connected_to" // Device connected to network
  | "located_at" // Device located at location
  | "nearby" // Physical proximity
  | "depends_on" // Service depends on device
  | "accesses"; // App accesses file

/** Relationship in the graph */
export interface Relationship {
  /** Source entity ID */
  from: string;
  /** Target entity ID */
  to: string;
  /** Relationship type */
  type: RelationshipType;
  /** Relationship weight (0-1) */
  weight: number;
  /** Creation timestamp */
  createdAt: number;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Event Types
// ============================================================================

/** Base environmental event */
export interface SpatialEvent {
  /** Event ID (auto-generated if not provided) */
  id?: string;
  /** Event timestamp (auto-generated if not provided) */
  timestamp?: number;
  /** Event type */
  type: string;
}

/** File system event */
export interface FileSystemEvent extends SpatialEvent {
  type: "file:create" | "file:change" | "file:delete" | "file:move";
  /** File path */
  path: string;
  /** Entity ID */
  entityId: string;
  /** For move events: previous path */
  previousPath?: string;
  /** File stats */
  stats?: {
    size: number;
    modifiedAt: number;
    mimeType: string;
  };
}

/** Process event */
export interface ProcessEvent extends SpatialEvent {
  type: "process:start" | "process:end";
  /** Process ID */
  pid: number;
  /** Entity ID */
  entityId: string;
  /** Application info */
  application: {
    name: string;
    executable: string;
    args: string[];
  };
  /** Exit code (for end events) */
  exitCode?: number;
}

/** Network device event */
export interface DeviceEvent extends SpatialEvent {
  type: "device:discover" | "device:update" | "device:lost";
  /** Device entity */
  device: DeviceEntity;
  /** Previous state (for updates) */
  previousState?: Partial<DeviceEntity>;
}

/** Network interface event */
export interface NetworkEvent extends SpatialEvent {
  type: "network:connect" | "network:disconnect" | "network:change";
  /** Network interface */
  network: NetworkEntity;
  /** Previous state (for changes) */
  previousState?: Partial<NetworkEntity>;
}

/** Location event */
export interface LocationEvent extends SpatialEvent {
  type: "location:change";
  /** New location */
  location: LocationEntity;
  /** Previous location */
  previousLocation?: LocationEntity;
}

/** Union of all spatial events */
export type AnySpatialEvent =
  | FileSystemEvent
  | ProcessEvent
  | DeviceEvent
  | NetworkEvent
  | LocationEvent;

// ============================================================================
// Context Types
// ============================================================================

/** Current environmental context */
export interface SpatialContext {
  /** Timestamp */
  timestamp: number;
  /** Current location (if known) */
  location?: LocationEntity;
  /** Active network interfaces */
  networks: NetworkEntity[];
  /** Currently running applications */
  activeApplications: ApplicationEntity[];
  /** Recently accessed files */
  activeFiles: FileEntity[];
  /** Nearby devices */
  nearbyDevices: DeviceEntity[];
  /** Current working directory */
  currentDirectory: string;
  /** Desktop environment */
  desktopEnvironment?: string;
}

// ============================================================================
// Configuration Types
// ============================================================================

/** File system monitor configuration */
export interface FileSystemConfig {
  /** Paths to watch */
  watchPaths: string[];
  /** Ignore patterns (glob) */
  ignorePatterns: string[];
  /** Follow symlinks */
  followSymlinks: boolean;
  /** Polling interval (ms, 0 for native) */
  pollingInterval: number;
}

/** Process monitor configuration */
export interface ProcessConfig {
  /** Scan interval (ms) */
  scanInterval: number;
  /** Track these process names */
  trackProcesses: string[];
  /** Ignore system processes */
  ignoreSystem: boolean;
}

/** Network monitor configuration */
export interface NetworkConfig {
  /** Enable mDNS discovery */
  enableMdns: boolean;
  /** Enable ARP scanning */
  enableArp: boolean;
  /** Scan interval (ms) */
  scanInterval: number;
  /** Interfaces to monitor */
  interfaces?: string[];
}

/** Spatial engine configuration */
export interface SpatialConfig {
  /** File system monitoring */
  filesystem?: Partial<FileSystemConfig>;
  /** Process monitoring */
  process?: Partial<ProcessConfig>;
  /** Network monitoring */
  network?: Partial<NetworkConfig>;
  /** Enable location detection */
  enableLocation: boolean;
  /** Event history retention (ms) */
  historyRetention: number;
}

// ============================================================================
// Graph Types
// ============================================================================

/** Graph query options */
export interface GraphQuery {
  /** Entity type filter */
  type?: EntityType;
  /** Relationship type filter */
  relationship?: RelationshipType;
  /** Maximum hops from source */
  maxHops?: number;
  /** Minimum relationship weight */
  minWeight?: number;
}

/** Graph search result */
export interface GraphResult {
  /** Entity */
  entity: Entity;
  /** Path from source */
  path: string[];
  /** Total path weight */
  weight: number;
  /** Relationships in path */
  relationships: Relationship[];
}

// ============================================================================
// Event Bus Interface
// ============================================================================

/** Spatial event bus interface */
export interface ISpatialEventBus extends EventEmitter {
  /** Emit a spatial event */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  emitEvent(event: any): void;
  /** Subscribe to events */
  on<T extends AnySpatialEvent>(event: T["type"] | "*", listener: (event: T) => void): this;
  /** Get recent event history */
  getHistory(options?: { since?: number; type?: string; limit?: number }): AnySpatialEvent[];
}

// ============================================================================
// Engine Interface
// ============================================================================

/** Spatial engine interface */
export interface ISpatialEngine {
  /** Event bus */
  readonly events: ISpatialEventBus;
  /** Start monitoring */
  start(): Promise<void>;
  /** Stop monitoring */
  stop(): Promise<void>;
  /** Get current context */
  getCurrentContext(): Promise<SpatialContext>;
  /** Query the environmental graph */
  queryGraph(fromId: string, options?: GraphQuery): GraphResult[];
  /** Find entity by ID */
  getEntity(id: string): Entity | undefined;
  /** Search entities by name/type */
  searchEntities(query: string, type?: EntityType): Entity[];
  /** Update location manually */
  setLocation(location: Partial<LocationEntity>): void;
}
