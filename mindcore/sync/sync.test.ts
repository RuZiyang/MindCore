/**
 * Cross-Platform Sync Tests
 *
 * Tests CRDT operations, sync engine, and conflict resolution.
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  LWWRegister,
  GSet,
  ORSet,
  LWWElemSet,
  CRDTMap,
  VectorClock,
  SyncDocument,
} from "./crdt.js";
import { SyncEngine } from "./engine.js";
import { SyncDocumentType } from "./types.js";

describe("CRDT Data Structures", () => {
  describe("LWWRegister", () => {
    it("should store and retrieve values", () => {
      const reg = new LWWRegister<string>("initial", "peer1");
      expect(reg.get()).toBe("initial");

      reg.set("updated");
      expect(reg.get()).toBe("updated");
    });

    it("should respect timestamps", () => {
      const reg = new LWWRegister<string>("first", "peer1");
      const now = Date.now();

      // Older timestamp should not update
      reg.set("second", now - 1000);
      expect(reg.get()).toBe("first");

      // Newer timestamp should update
      reg.set("third", now + 1000);
      expect(reg.get()).toBe("third");
    });

    it("should merge with other registers", () => {
      const reg1 = new LWWRegister<string>("value1", "peer1");
      const reg2 = new LWWRegister<string>("value2", "peer2");

      // Set reg2 with a later timestamp
      reg2.set("value2", Date.now() + 1000);

      reg1.merge(reg2);
      expect(reg1.get()).toBe("value2");
    });

    it("should serialize and deserialize", () => {
      const reg = new LWWRegister<number>(42, "peer1");
      reg.set(100, Date.now() + 1000);

      const serialized = reg.serialize();
      const deserialized = LWWRegister.deserialize<number>(serialized);

      expect(deserialized.get()).toBe(100);
    });
  });

  describe("GSet", () => {
    it("should add and check elements", () => {
      const set = new GSet<string>();
      set.add("a");
      set.add("b");

      expect(set.has("a")).toBe(true);
      expect(set.has("c")).toBe(false);
      expect(set.size()).toBe(2);
    });

    it("should not allow duplicates", () => {
      const set = new GSet<string>();
      set.add("a");
      set.add("a");

      expect(set.size()).toBe(1);
    });

    it("should merge with other sets", () => {
      const set1 = new GSet<string>();
      set1.add("a");
      set1.add("b");

      const set2 = new GSet<string>();
      set2.add("b");
      set2.add("c");

      set1.merge(set2);

      expect(set1.values()).toContain("a");
      expect(set1.values()).toContain("b");
      expect(set1.values()).toContain("c");
      expect(set1.size()).toBe(3);
    });

    it("should serialize and deserialize", () => {
      const set = new GSet<number>();
      set.add(1);
      set.add(2);
      set.add(3);

      const serialized = set.serialize();
      const deserialized = GSet.deserialize<number>(serialized);

      expect(deserialized.values()).toContain(1);
      expect(deserialized.values()).toContain(2);
      expect(deserialized.values()).toContain(3);
    });
  });

  describe("ORSet", () => {
    it("should add and remove elements", () => {
      const set = new ORSet<string>();
      set.add("a");
      set.add("b");

      expect(set.has("a")).toBe(true);

      set.remove("a");
      expect(set.has("a")).toBe(false);
      expect(set.has("b")).toBe(true);
    });

    it("should merge with other sets", () => {
      const set1 = new ORSet<string>();
      const tagA = set1.add("a");
      set1.add("b");

      const set2 = new ORSet<string>();
      set2.add("b");
      set2.add("c");

      // Remove "a" from set1
      set1.remove("a");

      set1.merge(set2);

      expect(set1.has("a")).toBe(false); // Was removed
      expect(set1.has("b")).toBe(true);
      expect(set1.has("c")).toBe(true);
    });

    it("should handle concurrent add and remove", () => {
      const set1 = new ORSet<string>();
      const set2 = new ORSet<string>();

      // Both add the same element
      const tag = set1.add("x");
      set2.add("x");

      // Remove from set1
      set1.remove("x");

      // Merge - element should be removed
      set2.merge(set1);
      expect(set2.has("x")).toBe(false);
    });

    it("should serialize and deserialize", () => {
      const set = new ORSet<string>();
      set.add("a");
      set.add("b");
      set.remove("a");

      const serialized = set.serialize();
      const deserialized = ORSet.deserialize<string>(serialized);

      expect(deserialized.has("a")).toBe(false);
      expect(deserialized.has("b")).toBe(true);
    });
  });

  describe("LWWElemSet", () => {
    it("should add and remove elements with timestamps", () => {
      const set = new LWWElemSet<string>();
      const now = Date.now();

      set.add("a", now);
      set.add("b", now + 100);
      set.remove("a", now + 200);

      expect(set.has("a")).toBe(false);
      expect(set.has("b")).toBe(true);
    });

    it("should respect timestamps for add after remove", () => {
      const set = new LWWElemSet<string>();
      const now = Date.now();

      set.add("a", now);
      set.remove("a", now + 100);
      set.add("a", now + 200); // Re-add after removal

      expect(set.has("a")).toBe(true);
    });

    it("should merge with other sets", () => {
      const set1 = new LWWElemSet<string>();
      const set2 = new LWWElemSet<string>();

      set1.add("a", 100);
      set1.add("b", 200);

      set2.add("b", 150);
      set2.add("c", 250);

      set1.merge(set2);

      expect(set1.has("a")).toBe(true);
      expect(set1.has("b")).toBe(true); // Later timestamp wins
      expect(set1.has("c")).toBe(true);
    });
  });

  describe("CRDTMap", () => {
    it("should set and get values", () => {
      const map = new CRDTMap<string>("peer1");
      map.set("key1", "value1");
      map.set("key2", "value2");

      expect(map.get("key1")).toBe("value1");
      expect(map.get("key2")).toBe("value2");
      expect(map.get("key3")).toBeUndefined();
    });

    it("should update existing keys", () => {
      const map = new CRDTMap<string>("peer1");
      map.set("key", "first");
      map.set("key", "second");

      expect(map.get("key")).toBe("second");
    });

    it("should merge with other maps", () => {
      const map1 = new CRDTMap<string>("peer1");
      map1.set("a", "value-a1");
      map1.set("b", "value-b1");

      const map2 = new CRDTMap<string>("peer2");
      map2.set("b", "value-b2");
      map2.set("c", "value-c2");

      // Update map2 with later timestamp
      map2.set("b", "value-b2-new", Date.now() + 1000);

      map1.merge(map2);

      expect(map1.get("a")).toBe("value-a1");
      expect(map1.get("b")).toBe("value-b2-new"); // Later timestamp wins
      expect(map1.get("c")).toBe("value-c2");
    });

    it("should serialize and deserialize", () => {
      const map = new CRDTMap<number>("peer1");
      map.set("x", 1);
      map.set("y", 2);

      const serialized = map.serialize();
      const deserialized = CRDTMap.deserialize<number>(serialized, "peer2");

      expect(deserialized.get("x")).toBe(1);
      expect(deserialized.get("y")).toBe(2);
    });
  });

  describe("VectorClock", () => {
    it("should increment and get values", () => {
      const vc = new VectorClock();
      vc.increment("peer1");
      vc.increment("peer1");
      vc.increment("peer2");

      expect(vc.get("peer1")).toBe(2);
      expect(vc.get("peer2")).toBe(1);
      expect(vc.get("peer3")).toBe(0);
    });

    it("should merge with other clocks", () => {
      const vc1 = new VectorClock();
      vc1.increment("a");
      vc1.increment("a");
      vc1.increment("b");

      const vc2 = new VectorClock();
      vc2.increment("a");
      vc2.increment("c");
      vc2.increment("c");

      vc1.merge(vc2);

      expect(vc1.get("a")).toBe(2); // Max of 2 and 1
      expect(vc1.get("b")).toBe(1);
      expect(vc1.get("c")).toBe(2);
    });

    it("should compare clocks", () => {
      const vc1 = new VectorClock();
      vc1.increment("a");
      vc1.increment("b");

      const vc2 = new VectorClock();
      vc2.increment("a");
      vc2.increment("a");
      vc2.increment("b");

      expect(vc1.compare(vc2)).toBe(-1); // vc1 < vc2
      expect(vc2.compare(vc1)).toBe(1); // vc2 > vc1

      // Concurrent
      const vc3 = new VectorClock();
      vc3.increment("a");
      vc3.increment("c");

      expect(vc1.compare(vc3)).toBe(0); // Concurrent
    });

    it("should serialize and deserialize", () => {
      const vc = new VectorClock();
      vc.increment("peer1");
      vc.increment("peer1");
      vc.increment("peer2");

      const serialized = vc.serialize();
      const deserialized = VectorClock.deserialize(serialized);

      expect(deserialized.get("peer1")).toBe(2);
      expect(deserialized.get("peer2")).toBe(1);
    });
  });

  describe("SyncDocument", () => {
    it("should store and retrieve state", () => {
      interface TestState {
        name: string;
        count: number;
      }

      const doc = new SyncDocument<TestState>("doc1", SyncDocumentType.SETTINGS, "peer1");
      doc.set("name", "test");
      doc.set("count", 42);

      expect(doc.get("name")).toBe("test");
      expect(doc.get("count")).toBe(42);
    });

    it("should track version", () => {
      const doc = new SyncDocument("doc1", SyncDocumentType.SETTINGS, "peer1");
      expect(doc.getVersion()).toBe(0);

      doc.set("key", "value");
      expect(doc.getVersion()).toBe(1);

      doc.set("key", "value2");
      expect(doc.getVersion()).toBe(2);
    });

    it("should apply operations", () => {
      const doc = new SyncDocument("doc1", SyncDocumentType.SETTINGS, "peer1");
      doc.set("key1", "value1");

      const operation = doc.generateOperation("update", { key2: "value2" });
      doc.applyOperation(operation);

      expect(doc.get("key1")).toBe("value1");
      expect(doc.get("key2")).toBe("value2");
    });

    it("should merge with other documents", () => {
      const doc1 = new SyncDocument("doc1", SyncDocumentType.SETTINGS, "peer1");
      doc1.set("a", "value-a");

      const doc2 = new SyncDocument("doc1", SyncDocumentType.SETTINGS, "peer2");
      doc2.set("b", "value-b");

      doc1.merge(doc2);

      expect(doc1.get("a")).toBe("value-a");
      expect(doc1.get("b")).toBe("value-b");
    });

    it("should serialize and deserialize", () => {
      interface TestState {
        x: number;
        y: string;
      }

      const doc = new SyncDocument<TestState>("doc1", SyncDocumentType.SETTINGS, "peer1");
      doc.set("x", 10);
      doc.set("y", "hello");

      const serialized = doc.serialize();
      const deserialized = SyncDocument.deserialize<TestState>(serialized, "peer2");

      expect(deserialized.id).toBe("doc1");
      expect(deserialized.type).toBe(SyncDocumentType.SETTINGS);
      expect(deserialized.get("x")).toBe(10);
      expect(deserialized.get("y")).toBe("hello");
    });
  });
});

describe("SyncEngine", () => {
  let engine: SyncEngine;

  beforeEach(async () => {
    engine = new SyncEngine({
      peerId: "test-peer",
      peerName: "Test Peer",
      deviceType: "desktop",
      syncIntervalMs: 1000,
      conflictStrategy: "last-write-wins",
    });
    await engine.initialize();
  });

  describe("initialization", () => {
    it("should initialize with correct state", () => {
      const state = engine.getState();
      expect(state.enabled).toBe(true);
      expect(state.connectedPeers).toEqual([]);
      expect(state.pendingOperations).toBe(0);
    });
  });

  describe("document management", () => {
    it("should register documents", () => {
      const doc = new SyncDocument("doc1", SyncDocumentType.SETTINGS, "peer1");
      engine.registerDocument(doc);

      const status = engine.getDocumentStatus("doc1");
      expect(status).not.toBeNull();
      expect(status!.documentId).toBe("doc1");
      expect(status!.type).toBe(SyncDocumentType.SETTINGS);
    });

    it("should unregister documents", () => {
      const doc = new SyncDocument("doc1", SyncDocumentType.SETTINGS, "peer1");
      engine.registerDocument(doc);
      engine.unregisterDocument("doc1");

      const status = engine.getDocumentStatus("doc1");
      expect(status).toBeNull();
    });
  });

  describe("peer management", () => {
    it("should add and remove peers", () => {
      const peer = {
        id: "peer1",
        name: "Peer 1",
        deviceType: "mobile" as const,
        lastSeen: Date.now(),
        status: "online" as const,
        capabilities: [SyncDocumentType.SETTINGS],
      };

      engine.addPeer(peer);
      expect(engine.getPeers()).toHaveLength(1);

      engine.removePeer("peer1");
      expect(engine.getPeers()).toHaveLength(0);
    });
  });

  describe("conflict resolution", () => {
    it("should track conflicts", async () => {
      const doc = new SyncDocument("doc1", SyncDocumentType.SETTINGS, "local-peer");
      doc.set("key", "local-value");
      engine.registerDocument(doc);

      // Simulate remote operation with conflicting data
      const remoteOp = {
        id: "op1",
        documentType: SyncDocumentType.SETTINGS,
        documentId: "doc1",
        type: "update" as const,
        data: { key: "remote-value" },
        timestamp: Date.now(),
        origin: "remote-peer",
        vectorClock: {},
      };

      await engine.receiveOperation(remoteOp);

      // With last-write-wins, conflict should be auto-resolved
      const conflicts = engine.getConflicts();
      expect(conflicts.length).toBe(0); // Auto-resolved
    });
  });

  describe("statistics", () => {
    it("should track statistics", () => {
      const stats = engine.getStatistics();
      expect(stats).toHaveProperty("operationsSent");
      expect(stats).toHaveProperty("operationsReceived");
      expect(stats).toHaveProperty("conflictsResolved");
    });
  });
});
