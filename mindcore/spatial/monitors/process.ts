/**
 * MindCore Spatial Awareness Engine - Process Monitor
 * Feature 1: Spatial Awareness Topology Engine - Process Monitoring
 *
 * Uses ps-list (MIT license) for cross-platform process listing
 * npm install ps-list
 */

import type { SpatialEventBus } from "../events.js";
import type { EnvironmentalGraph } from "../graph.js";
import type { ProcessConfig, ProcessEvent, ApplicationEntity } from "../types.js";

/** Default configuration */
const DEFAULT_CONFIG: ProcessConfig = {
  scanInterval: 5000, // 5 seconds
  trackProcesses: [], // Empty = track all
  ignoreSystem: true,
};

/** Process information from ps-list */
interface ProcessInfo {
  pid: number;
  name: string;
  cmd?: string;
  ppid?: number;
  cpu?: number;
  memory?: number;
  uid?: number;
}

/** Process monitor */
export class ProcessMonitor {
  private config: ProcessConfig;
  private eventBus: SpatialEventBus;
  private graph: EnvironmentalGraph;
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;
  private knownProcesses: Map<number, ApplicationEntity> = new Map();

  constructor(
    eventBus: SpatialEventBus,
    graph: EnvironmentalGraph,
    config?: Partial<ProcessConfig>,
  ) {
    this.eventBus = eventBus;
    this.graph = graph;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Start process monitoring
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    // Initial scan
    await this.scan();

    // Set up periodic scanning
    this.intervalId = setInterval(() => {
      this.scan().catch((err) => console.error("Process scan error:", err));
    }, this.config.scanInterval);

    this.isRunning = true;
  }

  /**
   * Stop process monitoring
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    this.isRunning = false;
  }

  /**
   * Scan running processes
   */
  private async scan(): Promise<void> {
    try {
      // Dynamic import ps-list
      const { default: psList } = await import("ps-list");
      const processes = await psList();

      const currentPids = new Set<number>();
      const currentEntities = new Map<number, ApplicationEntity>();

      for (const proc of processes) {
        // Skip system processes if configured
        if (this.config.ignoreSystem && this.isSystemProcess(proc)) {
          continue;
        }

        // Skip if not in track list (unless track list is empty)
        if (
          this.config.trackProcesses.length > 0 &&
          !this.config.trackProcesses.some((name) =>
            proc.name.toLowerCase().includes(name.toLowerCase()),
          )
        ) {
          continue;
        }

        currentPids.add(proc.pid);

        // Create entity
        const entity = this.createEntity(proc);
        currentEntities.set(proc.pid, entity);

        // Check if this is a new process
        if (!this.knownProcesses.has(proc.pid)) {
          this.handleProcessStart(entity);
        }

        // Update graph
        this.graph.addEntity(entity);
      }

      // Check for ended processes
      for (const [pid, entity] of Array.from(this.knownProcesses)) {
        if (!currentPids.has(pid)) {
          this.handleProcessEnd(entity);
          this.graph.removeEntity(entity.id);
        }
      }

      // Update known processes
      this.knownProcesses = currentEntities;
    } catch (error) {
      console.error("Failed to scan processes:", error);
    }
  }

  /**
   * Handle process start
   */
  private handleProcessStart(entity: ApplicationEntity): void {
    const event: ProcessEvent = {
      type: "process:start",
      pid: entity.pid,
      entityId: entity.id,
      application: {
        name: entity.name,
        executable: entity.executable,
        args: entity.args,
      },
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Handle process end
   */
  private handleProcessEnd(entity: ApplicationEntity): void {
    const event: ProcessEvent = {
      type: "process:end",
      pid: entity.pid,
      entityId: entity.id,
      application: {
        name: entity.name,
        executable: entity.executable,
        args: entity.args,
      },
      exitCode: undefined, // We don't know the exit code
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Create application entity from process info
   */
  private createEntity(proc: ProcessInfo): ApplicationEntity {
    const args = proc.cmd ? this.parseCommandLine(proc.cmd) : [];

    return {
      id: `app:${proc.pid}`,
      type: "application",
      name: proc.name,
      pid: proc.pid,
      executable: proc.cmd?.split(" ")[0] ?? proc.name,
      args: args.slice(1), // Remove executable name
      cpu: proc.cpu,
      memory: proc.memory,
      startedAt: Date.now(), // We don't know actual start time
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: {
        ppid: proc.ppid,
        uid: proc.uid,
        cmd: proc.cmd,
      },
    };
  }

  /**
   * Parse command line string into arguments
   */
  private parseCommandLine(cmd: string): string[] {
    // Simple parsing - split by space, respecting quotes
    const args: string[] = [];
    let current = "";
    let inQuotes = false;

    for (const char of cmd) {
      if (char === '"' || char === "'") {
        inQuotes = !inQuotes;
      } else if (char === " " && !inQuotes) {
        if (current) {
          args.push(current);
          current = "";
        }
      } else {
        current += char;
      }
    }

    if (current) {
      args.push(current);
    }

    return args;
  }

  /**
   * Check if process is a system process
   */
  private isSystemProcess(proc: ProcessInfo): boolean {
    // Common system process patterns
    const systemPatterns = [
      "kernel",
      "system",
      "launchd",
      "svchost",
      "wininit",
      "csrss",
      "smss",
      "services",
      "lsass",
      "registry",
      "dwm",
      "explorer", // Windows explorer is user-facing
      "finder", // macOS Finder is user-facing
      "dock",
      "windowserver",
      "kernel_task",
    ];

    const name = proc.name.toLowerCase();
    return systemPatterns.some((pattern) => name.includes(pattern));
  }

  /**
   * Check if monitor is running
   */
  isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Get currently tracked processes
   */
  getProcesses(): ApplicationEntity[] {
    return Array.from(this.knownProcesses.values());
  }
}
