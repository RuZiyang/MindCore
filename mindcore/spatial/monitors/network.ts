/**
 * MindCore Spatial Awareness Engine - Network Monitor
 * Feature 1: Spatial Awareness Topology Engine - Network Monitoring
 *
 * Uses built-in Node.js modules + @homebridge/ciao for mDNS
 * (ciao is already in OpenClaw dependencies)
 */

import { networkInterfaces } from "node:os";
import type { SpatialEventBus } from "../events.js";
import type { EnvironmentalGraph } from "../graph.js";
import type {
  NetworkConfig,
  NetworkEvent,
  DeviceEvent,
  NetworkEntity,
  DeviceEntity,
} from "../types.js";

/** Default configuration */
const DEFAULT_CONFIG: NetworkConfig = {
  enableMdns: true,
  enableArp: false, // Disabled by default (requires external tool)
  scanInterval: 30000, // 30 seconds
};

/** Network monitor */
export class NetworkMonitor {
  private config: NetworkConfig;
  private eventBus: SpatialEventBus;
  private graph: EnvironmentalGraph;
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;
  private knownDevices: Map<string, DeviceEntity> = new Map();
  private knownNetworks: Map<string, NetworkEntity> = new Map();
  private mdnsBrowser: unknown | null = null;

  constructor(
    eventBus: SpatialEventBus,
    graph: EnvironmentalGraph,
    config?: Partial<NetworkConfig>,
  ) {
    this.eventBus = eventBus;
    this.graph = graph;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Start network monitoring
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    // Initial scan
    await this.scanInterfaces();
    await this.scanDevices();

    // Set up periodic scanning
    this.intervalId = setInterval(() => {
      this.scanInterfaces().catch((err) => console.error("Network interface scan error:", err));
      this.scanDevices().catch((err) => console.error("Device scan error:", err));
    }, this.config.scanInterval);

    // Start mDNS discovery if enabled
    if (this.config.enableMdns) {
      await this.startMdnsDiscovery();
    }

    this.isRunning = true;
  }

  /**
   * Stop network monitoring
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    // Stop mDNS browser
    if (this.mdnsBrowser && typeof (this.mdnsBrowser as { stop: () => void }).stop === "function") {
      (this.mdnsBrowser as { stop: () => void }).stop();
      this.mdnsBrowser = null;
    }

    this.isRunning = false;
  }

  /**
   * Scan network interfaces
   */
  private async scanInterfaces(): Promise<void> {
    const interfaces = networkInterfaces();
    const currentInterfaces = new Map<string, NetworkEntity>();

    for (const [name, addrs] of Object.entries(interfaces)) {
      if (!addrs) {
        continue;
      }

      // Filter for IPv4 addresses
      const ipv4Addrs = addrs.filter((addr) => addr.family === "IPv4");

      for (const addr of ipv4Addrs) {
        // Skip loopback
        if (addr.internal) {
          continue;
        }

        const entity: NetworkEntity = {
          id: `network:${name}:${addr.address}`,
          type: "network",
          name: name,
          interface: name,
          ipAddress: addr.address,
          subnetMask: addr.netmask ?? "255.255.255.0",
          isConnected: true,
          isWifi: name.startsWith("wl") || name.startsWith("Wi-Fi") || name.startsWith("en"),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          metadata: {
            mac: addr.mac,
            cidr: addr.cidr,
          },
        };

        currentInterfaces.set(entity.id, entity);

        // Check for changes
        const existing = this.knownNetworks.get(entity.id);
        if (existing) {
          if (existing.ipAddress !== entity.ipAddress) {
            this.handleNetworkChange(entity, existing);
          }
        } else {
          this.handleNetworkConnect(entity);
        }

        this.graph.addEntity(entity);
      }
    }

    // Check for disconnected interfaces
    for (const [id, entity] of Array.from(this.knownNetworks)) {
      if (!currentInterfaces.has(id)) {
        this.handleNetworkDisconnect(entity);
        this.graph.removeEntity(id);
      }
    }

    this.knownNetworks = currentInterfaces;
  }

  /**
   * Scan for network devices
   */
  private async scanDevices(): Promise<void> {
    // ARP scanning would go here (requires platform-specific tools)
    // For now, we rely on mDNS discovery

    if (this.config.enableArp) {
      // Platform-specific ARP table reading
      // This is a placeholder - actual implementation would use
      // child_process to run `arp -a` (macOS/Linux) or `arp -a` (Windows)
    }
  }

  /**
   * Start mDNS service discovery
   */
  private async startMdnsDiscovery(): Promise<void> {
    try {
      // Use @homebridge/ciao which is already in OpenClaw deps
      const ciao = await import("@homebridge/ciao");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const browser = (ciao as any).createBrowser();

      browser.on("up", (service: unknown) => {
        this.handleMdnsServiceUp(service as MdnsService);
      });

      browser.on("down", (service: unknown) => {
        this.handleMdnsServiceDown(service as MdnsService);
      });

      browser.start();
      this.mdnsBrowser = browser;
    } catch (error) {
      console.error("Failed to start mDNS discovery:", error);
    }
  }

  /**
   * Handle mDNS service discovery
   */
  private handleMdnsServiceUp(service: MdnsService): void {
    const deviceId = `device:${service.addresses?.[0] ?? service.name}`;

    const entity: DeviceEntity = {
      id: deviceId,
      type: "device",
      name: service.name,
      hostname: service.hostname,
      ipAddress: service.addresses?.[0],
      discoveredVia: "mdns",
      lastSeenAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: {
        serviceType: service.type,
        port: service.port,
        txt: service.txt,
      },
    };

    const existing = this.knownDevices.get(deviceId);

    if (existing) {
      // Update existing
      this.knownDevices.set(deviceId, entity);
      this.graph.addEntity(entity);

      const event: DeviceEvent = {
        type: "device:update",
        device: entity,
        previousState: existing,
      };
      this.eventBus.emitEvent(event);
    } else {
      // New device
      this.knownDevices.set(deviceId, entity);
      this.graph.addEntity(entity);

      const event: DeviceEvent = {
        type: "device:discover",
        device: entity,
      };
      this.eventBus.emitEvent(event);
    }
  }

  /**
   * Handle mDNS service removal
   */
  private handleMdnsServiceDown(service: MdnsService): void {
    const deviceId = `device:${service.addresses?.[0] ?? service.name}`;
    const existing = this.knownDevices.get(deviceId);

    if (existing) {
      this.knownDevices.delete(deviceId);
      this.graph.removeEntity(deviceId);

      const event: DeviceEvent = {
        type: "device:lost",
        device: existing,
      };
      this.eventBus.emitEvent(event);
    }
  }

  /**
   * Handle network interface connection
   */
  private handleNetworkConnect(entity: NetworkEntity): void {
    const event: NetworkEvent = {
      type: "network:connect",
      network: entity,
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Handle network interface disconnection
   */
  private handleNetworkDisconnect(entity: NetworkEntity): void {
    const event: NetworkEvent = {
      type: "network:disconnect",
      network: entity,
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Handle network interface change
   */
  private handleNetworkChange(entity: NetworkEntity, previous: NetworkEntity): void {
    const event: NetworkEvent = {
      type: "network:change",
      network: entity,
      previousState: previous,
    };
    this.eventBus.emitEvent(event);
  }

  /**
   * Check if monitor is running
   */
  isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Get discovered devices
   */
  getDevices(): DeviceEntity[] {
    return Array.from(this.knownDevices.values());
  }

  /**
   * Get active network interfaces
   */
  getNetworks(): NetworkEntity[] {
    return Array.from(this.knownNetworks.values());
  }
}

/** mDNS service info from ciao */
interface MdnsService {
  name: string;
  type: string;
  hostname?: string;
  port?: number;
  addresses?: string[];
  txt?: Record<string, string>;
}
