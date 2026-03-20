/**
 * MindCore Complete Integration Test
 *
 * Tests all 8 core features working together.
 */

import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, afterAll } from "vitest";

describe("MindCore Complete Integration", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "mindcore-complete-"));
  });

  describe("Feature 1: DataBank (Encrypted Storage)", () => {
    it("should export DataBank", async () => {
      const { DataBank } = await import("../../mindcore/databank/index.js");
      expect(DataBank).toBeDefined();
    });
  });

  describe("Feature 2: Spatial Awareness", () => {
    it("should export Spatial Engine", async () => {
      const { SpatialEngine } = await import("../../mindcore/spatial/index.js");
      expect(SpatialEngine).toBeDefined();
    });
  });

  describe("Feature 3: Behavior Learning", () => {
    it("should export Behavior Engine", async () => {
      const { BehaviorEngine } = await import("../../mindcore/behavior/index.js");
      expect(BehaviorEngine).toBeDefined();
    });
  });

  describe("Feature 4: TimeMachine", () => {
    it("should export TimeMachine Engine", async () => {
      const { TimeMachineEngine, ContentStorage } =
        await import("../../mindcore/timemachine/index.js");
      expect(TimeMachineEngine).toBeDefined();
      expect(ContentStorage).toBeDefined();
    });
  });

  describe("Feature 5: Cross-Platform Sync", () => {
    it("should export Sync Engine and CRDTs", async () => {
      const { SyncEngine, LWWRegister, GSet, ORSet } = await import("../../mindcore/sync/index.js");
      expect(SyncEngine).toBeDefined();
      expect(LWWRegister).toBeDefined();
      expect(GSet).toBeDefined();
      expect(ORSet).toBeDefined();
    });
  });

  describe("Feature 6: Knowledge Base", () => {
    it("should export Knowledge Engine", async () => {
      const { KnowledgeEngine, EmbeddingManager } =
        await import("../../mindcore/knowledge/index.js");
      expect(KnowledgeEngine).toBeDefined();
      expect(EmbeddingManager).toBeDefined();
    });
  });

  describe("Feature 7: Emotional Computing", () => {
    it("should export Sentiment Analyzer", async () => {
      const { SentimentAnalyzer, EmotionType } = await import("../../mindcore/emotion/index.js");
      expect(SentimentAnalyzer).toBeDefined();
      expect(EmotionType).toBeDefined();
    });

    it("should analyze sentiment correctly", async () => {
      const { SentimentAnalyzer } = await import("../../mindcore/emotion/index.js");
      const analyzer = new SentimentAnalyzer();

      const positive = analyzer.analyze("This is amazing! I love it!");
      expect(positive.sentiment.score).toBeGreaterThan(0);

      const negative = analyzer.analyze("This is terrible. I hate it.");
      expect(negative.sentiment.score).toBeLessThan(0);
    });
  });

  describe("Feature 8: Conversation Branching", () => {
    it("should export Conversation Engine", async () => {
      const { ConversationEngine, NavigationDirection } =
        await import("../../mindcore/conversation/index.js");
      expect(ConversationEngine).toBeDefined();
      expect(NavigationDirection).toBeDefined();
    });
  });

  describe("All Features Integration", () => {
    it("should have all modules exportable from main index", async () => {
      const mindcore = await import("../../mindcore/index.js");

      // Check all main exports
      expect(mindcore.MindCore).toBeDefined();
      expect(mindcore.MINDCORE_VERSION).toBeDefined();
      expect(mindcore.DataBank).toBeDefined();
      expect(mindcore.SpatialEngine).toBeDefined();
      expect(mindcore.BehaviorEngine).toBeDefined();
      expect(mindcore.TimeMachineEngine).toBeDefined();
      expect(mindcore.SyncEngine).toBeDefined();
      expect(mindcore.KnowledgeEngine).toBeDefined();
      expect(mindcore.SentimentAnalyzer).toBeDefined();
      expect(mindcore.ConversationEngine).toBeDefined();
    });

    it("should have working CRDT implementations", async () => {
      const { LWWRegister, GSet, ORSet, VectorClock } =
        await import("../../mindcore/sync/index.js");

      // Test LWWRegister
      const reg = new LWWRegister<string>("initial", "peer1");
      reg.set("updated");
      expect(reg.get()).toBe("updated");

      // Test GSet
      const set = new GSet<string>();
      set.add("a");
      set.add("b");
      expect(set.has("a")).toBe(true);
      expect(set.size()).toBe(2);

      // Test VectorClock
      const vc = new VectorClock();
      vc.increment("peer1");
      expect(vc.get("peer1")).toBe(1);
    });

    it("should have working embedding calculations", async () => {
      const { EmbeddingManager } = await import("../../mindcore/knowledge/index.js");

      const a = [1, 0, 0];
      const b = [1, 0, 0];
      const c = [0, 1, 0];

      expect(EmbeddingManager.cosineSimilarity(a, b)).toBeCloseTo(1);
      expect(EmbeddingManager.cosineSimilarity(a, c)).toBeCloseTo(0);
    });
  });
});
