/**
 * MindCore Spatial Awareness Engine - Public API
 * Feature 1: Spatial Awareness Topology Engine - Environmental Brain
 *
 * Main entry point for the Spatial Awareness module.
 * Provides environmental perception capabilities to MindCore.
 *
 * @example
 * ```typescript
 * import { SpatialEngine, getGlobalEventBus, getGlobalGraph } from './mindcore/spatial/index.js';
 * import { DataBank } from './mindcore/databank/index.js';
 *
 * const bank = await DataBank.open({ password: '...' });
 * const events = getGlobalEventBus();
 * const graph = getGlobalGraph();
 *
 * const spatial = new SpatialEngine(bank, events, graph);
 * await spatial.start();
 *
 * // Get current context
 * const context = await spatial.getCurrentContext();
 * console.log('Active files:', context.activeFiles);
 *
 * // Query nearby devices
 * const nearby = spatial.queryGraph('device:my-macbook', {
 *   type: 'device',
 *   maxHops: 2
 * });
 *
 * // Listen for file changes
 * spatial.events.on('file:create', (event) => {
 *   console.log('New file:', event.path);
 * });
 * ```
 */

// Export main engine
export { SpatialEngine } from "./engine.js";

// Export event bus
export { SpatialEventBus, getGlobalEventBus, resetGlobalEventBus } from "./events.js";

// Export graph
export { EnvironmentalGraph, getGlobalGraph, resetGlobalGraph } from "./graph.js";

// Export monitors
export { FileSystemMonitor } from "./monitors/fs.js";
export { ProcessMonitor } from "./monitors/process.js";
export { NetworkMonitor } from "./monitors/network.js";

// Export types
export type {
  // Entity types
  Entity,
  EntityType,
  FileEntity,
  FolderEntity,
  ApplicationEntity,
  DeviceEntity,
  NetworkEntity,
  LocationEntity,

  // Relationship types
  Relationship,
  RelationshipType,

  // Event types
  SpatialEvent,
  FileSystemEvent,
  ProcessEvent,
  DeviceEvent,
  NetworkEvent,
  LocationEvent,
  AnySpatialEvent,

  // Context types
  SpatialContext,

  // Config types
  SpatialConfig,
  FileSystemConfig,
  ProcessConfig,
  NetworkConfig,

  // Graph types
  GraphQuery,
  GraphResult,

  // Interface types
  ISpatialEventBus,
  ISpatialEngine,
} from "./types.js";

// Version info
export const SPATIAL_VERSION = "1.0.0";
