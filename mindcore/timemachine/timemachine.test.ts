/**
 * TimeMachine + Cloud Recycle Bin Tests
 *
 * Tests snapshot creation, restoration, and recycle bin functionality.
 */

import { mkdtemp, writeFile, mkdir, readFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { TimeMachineEngine } from "./engine.js";
import { ContentStorage } from "./storage.js";
import { SnapshotType } from "./types.js";

describe("TimeMachineEngine", () => {
  let tempDir: string;
  let storageDir: string;
  let engine: TimeMachineEngine;
  let storage: ContentStorage;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "timemachine-test-"));
    storageDir = join(tempDir, "storage");

    storage = new ContentStorage({
      storagePath: storageDir,
      compressionEnabled: true,
      compressionLevel: 6,
    });

    engine = new TimeMachineEngine(
      {
        storagePath: storageDir,
        includePaths: [tempDir],
        excludePaths: ["storage"],
        autoSnapshot: false,
        maxSnapshots: 10,
      },
      storage,
    );

    await engine.initialize();
  });

  afterEach(async () => {
    await engine.dispose();
  });

  describe("createSnapshot", () => {
    it("should create a manual snapshot", async () => {
      // Create test files
      const testFile = join(tempDir, "test.txt");
      await writeFile(testFile, "Hello, World!");

      const snapshot = await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
        tags: ["test"],
        notes: "Test snapshot",
      });

      expect(snapshot).toBeDefined();
      expect(snapshot.id).toBeDefined();
      expect(snapshot.type).toBe(SnapshotType.MANUAL);
      expect(snapshot.tags).toContain("test");
      expect(snapshot.notes).toBe("Test snapshot");
      expect(snapshot.files.length).toBeGreaterThan(0);
    });

    it("should create an auto snapshot", async () => {
      const testFile = join(tempDir, "auto.txt");
      await writeFile(testFile, "Auto snapshot content");

      const snapshot = await engine.createSnapshot(SnapshotType.AUTO, {
        paths: [tempDir],
      });

      expect(snapshot.type).toBe(SnapshotType.AUTO);
    });

    it("should track file metadata", async () => {
      const testFile = join(tempDir, "meta.txt");
      await writeFile(testFile, "Metadata test");

      const snapshot = await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
      });

      const fileEntry = snapshot.files.find((f) => f.path.includes("meta.txt"));
      expect(fileEntry).toBeDefined();
      expect(fileEntry!.size).toBeGreaterThan(0);
      expect(fileEntry!.hash).toBeDefined();
      expect(fileEntry!.storageKey).toBeDefined();
    });
  });

  describe("listSnapshots", () => {
    it("should list all snapshots", async () => {
      await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
        tags: ["first"],
      });
      await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
        tags: ["second"],
      });

      const snapshots = await engine.listSnapshots();
      expect(snapshots.length).toBe(2);
    });

    it("should filter by type", async () => {
      await engine.createSnapshot(SnapshotType.MANUAL, { paths: [tempDir] });
      await engine.createSnapshot(SnapshotType.AUTO, { paths: [tempDir] });

      const manualSnapshots = await engine.listSnapshots({
        type: SnapshotType.MANUAL,
      });
      expect(manualSnapshots.length).toBe(1);
      expect(manualSnapshots[0].type).toBe(SnapshotType.MANUAL);
    });

    it("should filter by tags", async () => {
      await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
        tags: ["important"],
      });
      await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
        tags: ["other"],
      });

      const taggedSnapshots = await engine.listSnapshots({
        tags: ["important"],
      });
      expect(taggedSnapshots.length).toBe(1);
      expect(taggedSnapshots[0].tags).toContain("important");
    });
  });

  describe("restoreSnapshot", () => {
    it("should restore files from snapshot", async () => {
      // Create and snapshot files
      const testFile = join(tempDir, "restore-test.txt");
      await writeFile(testFile, "Original content");

      const snapshot = await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
      });

      // Modify the file
      await writeFile(testFile, "Modified content");

      // Restore from snapshot
      const restoreDir = join(tempDir, "restore");
      const result = await engine.restoreSnapshot(snapshot.id, {
        targetPath: restoreDir,
        overwrite: true,
      });

      expect(result.restored.length).toBeGreaterThan(0);

      // Verify restored content
      const restoredContent = await readFile(join(restoreDir, "restore-test.txt"), "utf-8");
      expect(restoredContent).toBe("Original content");
    });

    it("should respect overwrite option", async () => {
      const testFile = join(tempDir, "no-overwrite.txt");
      await writeFile(testFile, "Original");

      const snapshot = await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
      });

      const result = await engine.restoreSnapshot(snapshot.id, {
        targetPath: tempDir,
        overwrite: false,
      });

      // Should fail because file exists and overwrite is false
      expect(result.failed.length).toBeGreaterThan(0);
    });
  });

  describe("deleteSnapshot", () => {
    it("should delete a snapshot", async () => {
      const snapshot = await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
      });

      await engine.deleteSnapshot(snapshot.id);

      const snapshots = await engine.listSnapshots();
      expect(snapshots.find((s) => s.id === snapshot.id)).toBeUndefined();
    });

    it("should throw error for non-existent snapshot", async () => {
      await expect(engine.deleteSnapshot("non-existent-id")).rejects.toThrow();
    });
  });

  describe("compareSnapshots", () => {
    it("should compare two snapshots", async () => {
      // First snapshot
      const file1 = join(tempDir, "file1.txt");
      await writeFile(file1, "Content 1");

      const snapshot1 = await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
      });

      // Make changes
      const file2 = join(tempDir, "file2.txt");
      await writeFile(file2, "Content 2");
      await writeFile(file1, "Modified content");

      const snapshot2 = await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
      });

      const comparison = await engine.compareSnapshots(snapshot1.id, snapshot2.id);

      expect(comparison.added.length).toBeGreaterThan(0);
      expect(comparison.modified.length).toBeGreaterThan(0);
    });
  });

  describe("recycle bin", () => {
    it("should move file to recycle bin", async () => {
      const testFile = join(tempDir, "to-delete.txt");
      await writeFile(testFile, "Delete me");

      const item = await engine.moveToRecycleBin(testFile, "test");

      expect(item).toBeDefined();
      expect(item.originalPath).toBe(testFile);
      expect(item.source).toBe("test");
      expect(item.metadata.name).toBe("to-delete.txt");

      // Original file should be deleted
      await expect(access(testFile)).rejects.toThrow();
    });

    it("should list recycle bin items", async () => {
      const testFile = join(tempDir, "recycle-list.txt");
      await writeFile(testFile, "List me");
      await engine.moveToRecycleBin(testFile);

      const items = await engine.listRecycleBin();
      expect(items.length).toBe(1);
      expect(items[0].metadata.name).toBe("recycle-list.txt");
    });

    it("should restore from recycle bin", async () => {
      const testFile = join(tempDir, "restore-me.txt");
      await writeFile(testFile, "Restore me");

      const item = await engine.moveToRecycleBin(testFile);

      const restorePath = join(tempDir, "restored.txt");
      await engine.restoreFromRecycleBin(item.id, restorePath);

      const content = await readFile(restorePath, "utf-8");
      expect(content).toBe("Restore me");
    });

    it("should permanently delete from recycle bin", async () => {
      const testFile = join(tempDir, "permanent-delete.txt");
      await writeFile(testFile, "Delete permanently");

      const item = await engine.moveToRecycleBin(testFile);
      await engine.permanentlyDelete(item.id);

      const items = await engine.listRecycleBin();
      expect(items.find((i) => i.id === item.id)).toBeUndefined();
    });

    it("should empty recycle bin", async () => {
      const file1 = join(tempDir, "bin1.txt");
      const file2 = join(tempDir, "bin2.txt");
      await writeFile(file1, "Content 1");
      await writeFile(file2, "Content 2");

      await engine.moveToRecycleBin(file1);
      await engine.moveToRecycleBin(file2);

      const count = await engine.emptyRecycleBin();
      expect(count).toBe(2);

      const items = await engine.listRecycleBin();
      expect(items.length).toBe(0);
    });
  });

  describe("storage stats", () => {
    it("should return storage statistics", async () => {
      const testFile = join(tempDir, "stats.txt");
      await writeFile(testFile, "Stats test content");

      await engine.createSnapshot(SnapshotType.MANUAL, {
        paths: [tempDir],
      });

      const stats = await engine.getStorageStats();

      expect(stats).toHaveProperty("totalUsed");
      expect(stats).toHaveProperty("snapshotsUsed");
      expect(stats).toHaveProperty("recycleBinUsed");
      expect(stats).toHaveProperty("dedupSavings");
      expect(stats).toHaveProperty("snapshotCount");
      expect(stats).toHaveProperty("recycleBinCount");
      expect(stats.snapshotCount).toBe(1);
    });
  });

  describe("snapshot limits", () => {
    it("should enforce max snapshots limit", async () => {
      const limitedEngine = new TimeMachineEngine(
        {
          storagePath: storageDir,
          includePaths: [tempDir],
          excludePaths: ["storage"],
          autoSnapshot: false,
          maxSnapshots: 3,
        },
        storage,
      );

      await limitedEngine.initialize();

      // Create more than max snapshots
      for (let i = 0; i < 5; i++) {
        const file = join(tempDir, `limit-test-${i}.txt`);
        await writeFile(file, `Content ${i}`);
        await limitedEngine.createSnapshot(SnapshotType.AUTO, {
          paths: [tempDir],
        });
      }

      const snapshots = await limitedEngine.listSnapshots();
      expect(snapshots.length).toBeLessThanOrEqual(3);

      await limitedEngine.dispose();
    });
  });
});

describe("ContentStorage", () => {
  let tempDir: string;
  let storage: ContentStorage;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "storage-test-"));
    storage = new ContentStorage({
      storagePath: tempDir,
      compressionEnabled: true,
      compressionLevel: 6,
    });
    await storage.initialize();
  });

  describe("store and retrieve", () => {
    it("should store and retrieve content", async () => {
      const content = Buffer.from("Test content");
      const hash = await storage.store(content);

      const retrieved = await storage.retrieve(hash);
      expect(retrieved.toString()).toBe("Test content");
    });

    it("should deduplicate identical content", async () => {
      const content = Buffer.from("Duplicate content");
      const hash1 = await storage.store(content);
      const hash2 = await storage.store(content);

      expect(hash1).toBe(hash2);

      const stats = await storage.getStats();
      expect(stats.totalObjects).toBe(1);
    });

    it("should store and retrieve files", async () => {
      const filePath = join(tempDir, "test-file.txt");
      await writeFile(filePath, "File content");

      const { hash, size } = await storage.storeFile(filePath);
      expect(size).toBe(12); // "File content".length

      const retrievePath = join(tempDir, "retrieved.txt");
      await storage.retrieveFile(hash, retrievePath);

      const content = await readFile(retrievePath, "utf-8");
      expect(content).toBe("File content");
    });

    it("should check if content exists", async () => {
      const content = Buffer.from("Exists test");
      const hash = await storage.store(content);

      expect(await storage.exists(hash)).toBe(true);
      expect(await storage.exists("non-existent-hash")).toBe(false);
    });
  });

  describe("reference counting", () => {
    it("should release content references", async () => {
      const content = Buffer.from("Release test");
      const hash = await storage.store(content);

      // Store again (increases ref count)
      await storage.store(content);

      // Release once
      await storage.release(hash);
      expect(await storage.exists(hash)).toBe(true);

      // Release again
      await storage.release(hash);
      expect(await storage.exists(hash)).toBe(false);
    });
  });

  describe("statistics", () => {
    it("should return storage statistics", async () => {
      const content1 = Buffer.from("Content 1");
      const content2 = Buffer.from("Content 2");

      await storage.store(content1);
      await storage.store(content2);

      const stats = await storage.getStats();
      expect(stats.totalObjects).toBe(2);
      expect(stats.totalSize).toBe(18); // 9 + 9
    });

    it("should calculate dedup savings", async () => {
      const content = Buffer.from("Savings test");

      // Store same content 3 times
      await storage.store(content);
      await storage.store(content);
      await storage.store(content);

      const stats = await storage.getStats();
      expect(stats.dedupSavings).toBeGreaterThan(0);
    });
  });
});
