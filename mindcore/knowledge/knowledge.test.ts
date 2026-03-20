/**
 * User Knowledge Base Tests
 *
 * Tests knowledge entry management, embeddings, and semantic search.
 */

import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { EmbeddingManager, HashEmbedding, StatisticalEmbedding } from "./embeddings.js";
import { KnowledgeEngine } from "./engine.js";
import { ContentType } from "./types.js";

describe("KnowledgeEngine", () => {
  let tempDir: string;
  let engine: KnowledgeEngine;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "knowledge-test-"));
    engine = new KnowledgeEngine({
      storagePath: tempDir,
      embeddingDimension: 128,
      maxEntries: 100,
      defaultSearchLimit: 10,
      similarityThreshold: 0.5,
      autoIndex: false,
      indexIntervalMinutes: 60,
    });
    await engine.initialize();
  });

  afterEach(async () => {
    await engine.dispose();
  });

  describe("addEntry", () => {
    it("should add a knowledge entry", async () => {
      const entry = await engine.addEntry("This is a test entry", {
        contentType: ContentType.TEXT,
        title: "Test Entry",
        tags: ["test", "example"],
      });

      expect(entry).toBeDefined();
      expect(entry.id).toBeDefined();
      expect(entry.content).toBe("This is a test entry");
      expect(entry.contentType).toBe(ContentType.TEXT);
      expect(entry.metadata.title).toBe("Test Entry");
      expect(entry.metadata.tags).toContain("test");
      expect(entry.embedding).toBeDefined();
      expect(entry.embedding!.length).toBe(128);
    });

    it("should add entries with different content types", async () => {
      const codeEntry = await engine.addEntry("const x = 1;", {
        contentType: ContentType.CODE,
        language: "javascript",
      });

      const urlEntry = await engine.addEntry("https://example.com", {
        contentType: ContentType.URL,
      });

      expect(codeEntry.contentType).toBe(ContentType.CODE);
      expect(urlEntry.contentType).toBe(ContentType.URL);
    });
  });

  describe("getEntry", () => {
    it("should retrieve an entry by ID", async () => {
      const entry = await engine.addEntry("Test content");
      const retrieved = engine.getEntry(entry.id);

      expect(retrieved).not.toBeNull();
      expect(retrieved!.id).toBe(entry.id);
      expect(retrieved!.content).toBe("Test content");
    });

    it("should return null for non-existent entry", () => {
      const retrieved = engine.getEntry("non-existent-id");
      expect(retrieved).toBeNull();
    });
  });

  describe("updateEntry", () => {
    it("should update entry content", async () => {
      const entry = await engine.addEntry("Original content");
      const updated = await engine.updateEntry(entry.id, {
        content: "Updated content",
      });

      expect(updated).not.toBeNull();
      expect(updated!.content).toBe("Updated content");
      expect(updated!.updatedAt).toBeGreaterThan(entry.createdAt);
    });

    it("should update entry metadata", async () => {
      const entry = await engine.addEntry("Content", { tags: ["old"] });
      const updated = await engine.updateEntry(entry.id, {
        metadata: { tags: ["new"], title: "New Title" },
      });

      expect(updated!.metadata.tags).toContain("new");
      expect(updated!.metadata.title).toBe("New Title");
    });

    it("should return null for non-existent entry", async () => {
      const updated = await engine.updateEntry("non-existent", { content: "test" });
      expect(updated).toBeNull();
    });
  });

  describe("deleteEntry", () => {
    it("should delete an entry", async () => {
      const entry = await engine.addEntry("To be deleted");
      const deleted = await engine.deleteEntry(entry.id);

      expect(deleted).toBe(true);
      expect(engine.getEntry(entry.id)).toBeNull();
    });

    it("should return false for non-existent entry", async () => {
      const deleted = await engine.deleteEntry("non-existent");
      expect(deleted).toBe(false);
    });
  });

  describe("listEntries", () => {
    it("should list all entries", async () => {
      await engine.addEntry("Entry 1", { contentType: ContentType.TEXT });
      await engine.addEntry("Entry 2", { contentType: ContentType.CODE });
      await engine.addEntry("Entry 3", { contentType: ContentType.TEXT });

      const entries = engine.listEntries();
      expect(entries.length).toBe(3);
    });

    it("should filter by content type", async () => {
      await engine.addEntry("Entry 1", { contentType: ContentType.TEXT });
      await engine.addEntry("Entry 2", { contentType: ContentType.CODE });

      const textEntries = engine.listEntries({ contentType: ContentType.TEXT });
      expect(textEntries.length).toBe(1);
      expect(textEntries[0].contentType).toBe(ContentType.TEXT);
    });

    it("should filter by tags", async () => {
      await engine.addEntry("Entry 1", { tags: ["important"] });
      await engine.addEntry("Entry 2", { tags: ["other"] });
      await engine.addEntry("Entry 3", { tags: ["important", "other"] });

      const importantEntries = engine.listEntries({ tags: ["important"] });
      expect(importantEntries.length).toBe(2);
    });
  });

  describe("search", () => {
    it("should find semantically similar entries", async () => {
      await engine.addEntry("JavaScript programming language");
      await engine.addEntry("Python programming language");
      await engine.addEntry("Coffee is a beverage");

      const results = await engine.search({ query: "programming code" });

      expect(results.length).toBeGreaterThan(0);
      // Programming-related entries should rank higher
      expect(results[0].score).toBeGreaterThan(0.5);
    });

    it("should respect search limit", async () => {
      for (let i = 0; i < 10; i++) {
        await engine.addEntry(`Entry ${i} about programming`);
      }

      const results = await engine.search({ query: "programming", limit: 3 });
      expect(results.length).toBeLessThanOrEqual(3);
    });

    it("should filter by content type", async () => {
      await engine.addEntry("JavaScript code", { contentType: ContentType.CODE });
      await engine.addEntry("JavaScript article", { contentType: ContentType.TEXT });

      const results = await engine.search({
        query: "JavaScript",
        contentType: ContentType.CODE,
      });

      expect(results.every((r) => r.entry.contentType === ContentType.CODE)).toBe(true);
    });
  });

  describe("findSimilar", () => {
    it("should find similar entries", async () => {
      const entry1 = await engine.addEntry("Machine learning and artificial intelligence");
      await engine.addEntry("Deep learning neural networks");
      await engine.addEntry("Cooking recipes and food");

      const similar = await engine.findSimilar(entry1.id, 2);

      expect(similar.length).toBeGreaterThan(0);
      // AI-related entry should be more similar
      expect(similar[0].score).toBeGreaterThan(0.5);
    });
  });

  describe("export and import", () => {
    it("should export knowledge base", async () => {
      await engine.addEntry("Entry 1");
      await engine.addEntry("Entry 2");

      const exported = await engine.export();

      expect(exported.version).toBe("1.0");
      expect(exported.entries.length).toBe(2);
      expect(exported.graph).toBeDefined();
    });

    it("should import knowledge base", async () => {
      const entry1 = await engine.addEntry("Original entry");

      const exportData = await engine.export();

      // Clear and re-import
      await engine.deleteEntry(entry1.id);
      const result = await engine.import(exportData);

      expect(result.added).toBe(1);
      expect(engine.getEntry(entry1.id)).not.toBeNull();
    });
  });

  describe("statistics", () => {
    it("should track statistics", async () => {
      await engine.addEntry("Entry 1");
      await engine.addEntry("Entry 2");

      const stats = engine.getStats();

      expect(stats.totalEntries).toBe(2);
      expect(stats.totalVectors).toBe(2);
    });
  });
});

describe("Embeddings", () => {
  describe("HashEmbedding", () => {
    it("should generate embeddings", async () => {
      const embedder = new HashEmbedding(128);
      const embedding = await embedder.generate("Test text");

      expect(embedding.length).toBe(128);
      expect(embedding.every((v) => typeof v === "number")).toBe(true);
    });

    it("should generate consistent embeddings for same text", async () => {
      const embedder = new HashEmbedding(128);
      const embedding1 = await embedder.generate("Same text");
      const embedding2 = await embedder.generate("Same text");

      expect(embedding1).toEqual(embedding2);
    });

    it("should generate different embeddings for different text", async () => {
      const embedder = new HashEmbedding(128);
      const embedding1 = await embedder.generate("Text A");
      const embedding2 = await embedder.generate("Text B");

      expect(embedding1).not.toEqual(embedding2);
    });
  });

  describe("StatisticalEmbedding", () => {
    it("should generate embeddings after building vocabulary", async () => {
      const embedder = new StatisticalEmbedding(64);
      embedder.buildVocabulary([
        "The quick brown fox",
        "Jumped over the lazy dog",
        "Programming in JavaScript",
      ]);

      const embedding = await embedder.generate("fox dog programming");

      expect(embedding.length).toBe(64);
    });
  });

  describe("EmbeddingManager", () => {
    it("should calculate cosine similarity", () => {
      const a = [1, 0, 0];
      const b = [1, 0, 0];
      const c = [0, 1, 0];

      expect(EmbeddingManager.cosineSimilarity(a, b)).toBeCloseTo(1);
      expect(EmbeddingManager.cosineSimilarity(a, c)).toBeCloseTo(0);
    });

    it("should calculate euclidean distance", () => {
      const a = [0, 0, 0];
      const b = [3, 4, 0];

      expect(EmbeddingManager.euclideanDistance(a, b)).toBe(5);
    });

    it("should find nearest neighbors", () => {
      const query = [1, 0, 0];
      const candidates = [
        { id: "a", embedding: [1, 0, 0] },
        { id: "b", embedding: [0, 1, 0] },
        { id: "c", embedding: [0.9, 0.1, 0] },
        { id: "d", embedding: [0, 0, 1] },
      ];

      const nearest = EmbeddingManager.findNearest(query, candidates, 2);

      expect(nearest.length).toBe(2);
      expect(nearest[0].id).toBe("a");
      expect(nearest[0].score).toBeCloseTo(1);
    });
  });
});
