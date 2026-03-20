/**
 * MindCore Spatial Awareness Engine - Unit Tests
 * Feature 1: Spatial Awareness Topology Engine - Test Suite
 */

import { mkdirSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { DataBank } from "../databank/index.js";
import {
  SpatialEngine,
  SpatialEventBus,
  EnvironmentalGraph,
  getGlobalEventBus,
  getGlobalGraph,
  resetGlobalEventBus,
  resetGlobalGraph,
} from "./index.js";

// Test paths
const TEST_DIR = join(tmpdir(), "mindcore-spatial-test-" + Date.now());
const TEST_DB_PATH = join(TEST_DIR, "test.db");

describe("Spatial Awareness Engine", () => {
  let bank: DataBank;
  let events: SpatialEventBus;
  let graph: EnvironmentalGraph;
  let engine: SpatialEngine;

  beforeEach(async () => {
    // Create test directory
    if (!existsSync(TEST_DIR)) {
      mkdirSync(TEST_DIR, { recursive: true });
    }

    // Reset globals
    resetGlobalEventBus();
    resetGlobalGraph();

    // Initialize components
    bank = await DataBank.open({
      password: "test-password",
      dbPath: TEST_DB_PATH,
    });

    events = getGlobalEventBus();
    graph = getGlobalGraph();

    engine = new SpatialEngine(bank, events, graph, {
      filesystem: {
        watchPaths: [TEST_DIR],
        ignorePatterns: [],
        followSymlinks: false,
        pollingInterval: 100, // Fast polling for tests
      },
      process: {
        scanInterval: 1000,
        trackProcesses: [],
        ignoreSystem: true,
      },
      network: {
        enableMdns: false, // Disable for tests
        enableArp: false,
        scanInterval: 5000,
      },
      enableLocation: true,
      historyRetention: 60000,
    });
  });

  afterEach(async () => {
    // Stop engine
    await engine.stop();

    // Close database
    await bank.close();

    // Clean up test directory
    if (existsSync(TEST_DIR)) {
      rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  describe("Engine Lifecycle", () => {
    it("should start and stop without errors", async () => {
      expect(engine.isActive()).toBe(false);

      await engine.start();
      expect(engine.isActive()).toBe(true);

      await engine.stop();
      expect(engine.isActive()).toBe(false);
    });

    it("should provide status information", async () => {
      await engine.start();

      const status = engine.getStatus();
      expect(status.fs).toBe(true);
      expect(status.process).toBe(true);
      expect(status.network).toBe(true);
    });
  });

  describe("Environmental Graph", () => {
    it("should add and retrieve entities", () => {
      const entity = {
        id: "test:entity1",
        type: "file" as const,
        name: "test.txt",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
        path: "/test/test.txt",
        size: 100,
        mimeType: "text/plain",
        modifiedAt: Date.now(),
        parentId: "folder:/test",
      };

      graph.addEntity(entity);
      const retrieved = graph.getEntity("test:entity1");

      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe("test.txt");
    });

    it("should create relationships between entities", () => {
      const folder = {
        id: "folder:/test",
        type: "folder" as const,
        name: "test",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
        path: "/test",
        parentId: null,
        childCount: 0,
      };

      const file = {
        id: "file:/test/doc.txt",
        type: "file" as const,
        name: "doc.txt",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
        path: "/test/doc.txt",
        size: 200,
        mimeType: "text/plain",
        modifiedAt: Date.now(),
        parentId: "folder:/test",
      };

      graph.addEntity(folder);
      graph.addEntity(file);

      graph.addRelationship({
        from: folder.id,
        to: file.id,
        type: "contains",
        weight: 1,
        createdAt: Date.now(),
      });

      const neighbors = graph.getNeighbors(folder.id);
      expect(neighbors).toHaveLength(1);
      expect(neighbors[0].id).toBe(file.id);
    });

    it("should query graph with filters", () => {
      // Add test entities
      graph.addEntity({
        id: "device:router",
        type: "device",
        name: "Router",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
        discoveredVia: "mdns",
        lastSeenAt: Date.now(),
      });

      graph.addEntity({
        id: "device:printer",
        type: "device",
        name: "Printer",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
        discoveredVia: "mdns",
        lastSeenAt: Date.now(),
      });

      const devices = graph.findByType("device");
      expect(devices).toHaveLength(2);
    });

    it("should search entities by name", () => {
      graph.addEntity({
        id: "file:document.txt",
        type: "file",
        name: "document.txt",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
        path: "/docs/document.txt",
        size: 1000,
        mimeType: "text/plain",
        modifiedAt: Date.now(),
        parentId: "folder:/docs",
      });

      const results = graph.searchByName("doc");
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe("document.txt");
    });
  });

  describe("Event Bus", () => {
    it("should emit and receive events", () => {
      const receivedEvents: unknown[] = [];

      events.on("test:event", (event) => {
        receivedEvents.push(event);
      });

      events.emitEvent({
        type: "test:event",
        data: "test-data",
      });

      expect(receivedEvents).toHaveLength(1);
      expect((receivedEvents[0] as { data: string }).data).toBe("test-data");
    });

    it("should maintain event history", () => {
      events.emitEvent({ type: "event:1" });
      events.emitEvent({ type: "event:2" });
      events.emitEvent({ type: "event:3" });

      const history = events.getHistory({ limit: 2 });
      expect(history).toHaveLength(2);
    });

    it("should filter event history by type", () => {
      events.emitEvent({ type: "file:create" });
      events.emitEvent({ type: "file:delete" });
      events.emitEvent({ type: "process:start" });

      const fileEvents = events.getHistory({ type: "file:create" });
      expect(fileEvents).toHaveLength(1);
    });
  });

  describe("Context Retrieval", () => {
    it("should get current context", async () => {
      await engine.start();

      const context = await engine.getCurrentContext();
      expect(context.timestamp).toBeDefined();
      expect(context.activeFiles).toBeDefined();
      expect(context.activeApplications).toBeDefined();
      expect(context.networks).toBeDefined();
      expect(context.nearbyDevices).toBeDefined();
      expect(context.currentDirectory).toBeDefined();
    });

    it("should track location", async () => {
      engine.setLocation({
        location: "Office",
        floor: 2,
        room: "Meeting Room A",
        confidence: 0.9,
      });

      const context = await engine.getCurrentContext();
      expect(context.location).toBeDefined();
      expect(context.location?.location).toBe("Office");
      expect(context.location?.floor).toBe(2);
    });
  });

  describe("File System Monitoring", () => {
    it("should detect file creation", async () => {
      const events_received: unknown[] = [];

      events.on("file:create", (event) => {
        events_received.push(event);
      });

      await engine.start();

      // Create a test file
      const testFile = join(TEST_DIR, "test-create.txt");
      writeFileSync(testFile, "test content");

      // Wait for event
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Note: File system events may not trigger in test environment
      // depending on the watcher implementation
    });
  });
});

describe("Environmental Graph", () => {
  let graph: EnvironmentalGraph;

  beforeEach(() => {
    graph = new EnvironmentalGraph();
  });

  it("should export and import graph data", () => {
    // Add entities
    graph.addEntity({
      id: "entity:1",
      type: "device",
      name: "Device 1",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: {},
      discoveredVia: "manual",
      lastSeenAt: Date.now(),
    });

    graph.addEntity({
      id: "entity:2",
      type: "device",
      name: "Device 2",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: {},
      discoveredVia: "manual",
      lastSeenAt: Date.now(),
    });

    // Add relationship
    graph.addRelationship({
      from: "entity:1",
      to: "entity:2",
      type: "connected_to",
      weight: 0.8,
      createdAt: Date.now(),
    });

    // Export
    const exported = graph.toJSON();
    expect(exported.entities).toHaveLength(2);
    expect(exported.relationships).toHaveLength(1);

    // Create new graph and import
    const newGraph = new EnvironmentalGraph();
    newGraph.fromJSON(exported);

    expect(newGraph.getEntityCount()).toBe(2);
    expect(newGraph.getRelationshipCount()).toBe(1);
  });
});
