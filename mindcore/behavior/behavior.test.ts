/**
 * Behavior Learning Engine Tests
 *
 * Tests behavior pattern recognition, prediction, and learning capabilities.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { BehaviorEngine } from "./engine.js";
import { type ActionType, type BehaviorEvent, type BehaviorEngineConfig } from "./types.js";

describe("BehaviorEngine", () => {
  let engine: BehaviorEngine;
  const config: BehaviorEngineConfig = {
    minPatternSupport: 2,
    maxPatternLength: 3,
    predictionConfidenceThreshold: 0.3,
    modelUpdateIntervalMs: 1000,
    maxHistorySize: 100,
  };

  beforeEach(() => {
    engine = new BehaviorEngine(config);
  });

  describe("recordEvent", () => {
    it("should record a behavior event", async () => {
      const event: BehaviorEvent = {
        id: "test-1",
        timestamp: Date.now(),
        action: "file:open",
        target: "/path/to/file.txt",
        context: {
          hour: 10,
          dayOfWeek: 1,
          timeSinceLastAction: 0,
        },
        success: true,
        metadata: {},
      };

      await engine.recordEvent(event);

      const stats = engine.getStats();
      expect(stats.totalEvents).toBe(1);
    });

    it("should record multiple events", async () => {
      const events: BehaviorEvent[] = [
        {
          id: "test-1",
          timestamp: Date.now(),
          action: "file:open",
          target: "/path/to/file1.txt",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 0,
          },
          success: true,
          metadata: {},
        },
        {
          id: "test-2",
          timestamp: Date.now() + 1000,
          action: "file:save",
          target: "/path/to/file1.txt",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 1000,
          },
          success: true,
          metadata: {},
        },
        {
          id: "test-3",
          timestamp: Date.now() + 2000,
          action: "file:close",
          target: "/path/to/file1.txt",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 1000,
          },
          success: true,
          metadata: {},
        },
      ];

      for (const event of events) {
        await engine.recordEvent(event);
      }

      const stats = engine.getStats();
      expect(stats.totalEvents).toBe(3);
    });
  });

  describe("predictNextActions", () => {
    it("should return empty predictions for empty history", async () => {
      const predictions = await engine.predictNextActions({}, 5);
      expect(predictions).toHaveLength(0);
    });

    it("should predict based on learned patterns", async () => {
      // Train with a clear pattern: open -> save -> close
      const baseTime = Date.now();

      for (let i = 0; i < 5; i++) {
        await engine.recordEvent({
          id: `train-${i}-1`,
          timestamp: baseTime + i * 10000,
          action: "file:open",
          target: "/project/src/main.ts",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 0,
            activeApp: "vscode",
          },
          success: true,
          metadata: {},
        });
        await engine.recordEvent({
          id: `train-${i}-2`,
          timestamp: baseTime + i * 10000 + 1000,
          action: "file:save",
          target: "/project/src/main.ts",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 1000,
            activeApp: "vscode",
          },
          success: true,
          metadata: {},
        });
        await engine.recordEvent({
          id: `train-${i}-3`,
          timestamp: baseTime + i * 10000 + 2000,
          action: "file:close",
          target: "/project/src/main.ts",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 1000,
            activeApp: "vscode",
          },
          success: true,
          metadata: {},
        });
      }

      // Trigger model training
      await engine.forceTraining();

      // Now test prediction after open action
      const predictions = await engine.predictNextActions(
        {
          previousAction: "file:open",
          activeApp: "vscode",
        },
        3,
      );

      expect(predictions.length).toBeGreaterThan(0);
      // Most likely next action should be file:save
      if (predictions.length > 0) {
        expect(predictions[0].confidence).toBeGreaterThan(0);
      }
    });
  });

  describe("getPatterns", () => {
    it("should return empty patterns initially", () => {
      const patterns = engine.getPatterns();
      expect(patterns).toHaveLength(0);
    });

    it("should return discovered patterns after training", async () => {
      const baseTime = Date.now();

      // Create a repetitive pattern
      for (let i = 0; i < 5; i++) {
        await engine.recordEvent({
          id: `p-${i}-1`,
          timestamp: baseTime + i * 10000,
          action: "file:open",
          target: "/file.txt",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 0,
          },
          success: true,
          metadata: {},
        });
        await engine.recordEvent({
          id: `p-${i}-2`,
          timestamp: baseTime + i * 10000 + 1000,
          action: "file:save",
          target: "/file.txt",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 1000,
          },
          success: true,
          metadata: {},
        });
      }

      await engine.forceTraining();

      const patterns = engine.getPatterns();
      expect(patterns.length).toBeGreaterThan(0);

      // Check pattern structure
      const pattern = patterns[0];
      expect(pattern).toHaveProperty("id");
      expect(pattern).toHaveProperty("pattern");
      expect(pattern).toHaveProperty("support");
      expect(pattern).toHaveProperty("confidence");
    });
  });

  describe("clearHistory", () => {
    it("should clear event history", async () => {
      await engine.recordEvent({
        id: "clear-test",
        timestamp: Date.now(),
        action: "file:open",
        target: "/test.txt",
        context: {
          hour: 10,
          dayOfWeek: 1,
          timeSinceLastAction: 0,
        },
        success: true,
        metadata: {},
      });

      expect(engine.getStats().totalEvents).toBe(1);

      await engine.clearHistory();

      expect(engine.getStats().totalEvents).toBe(0);
    });
  });

  describe("resetModel", () => {
    it("should reset the entire model", async () => {
      const baseTime = Date.now();

      // Add events and train
      for (let i = 0; i < 3; i++) {
        await engine.recordEvent({
          id: `reset-${i}`,
          timestamp: baseTime + i * 1000,
          action: "file:open",
          target: "/test.txt",
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 0,
          },
          success: true,
          metadata: {},
        });
      }

      await engine.forceTraining();
      expect(engine.getPatterns().length).toBeGreaterThan(0);

      // Reset model
      await engine.resetModel();

      expect(engine.getPatterns()).toHaveLength(0);
      expect(engine.getStats().totalEvents).toBe(0);
    });
  });

  describe("getStats", () => {
    it("should return initial statistics", () => {
      const stats = engine.getStats();

      expect(stats).toHaveProperty("totalEvents", 0);
      expect(stats).toHaveProperty("uniqueActions", 0);
      expect(stats).toHaveProperty("patternCount", 0);
    });

    it("should update statistics after events", async () => {
      await engine.recordEvent({
        id: "stats-test",
        timestamp: Date.now(),
        action: "file:open",
        target: "/test.txt",
        context: {
          hour: 10,
          dayOfWeek: 1,
          timeSinceLastAction: 0,
        },
        success: true,
        metadata: {},
      });

      const stats = engine.getStats();
      expect(stats.totalEvents).toBe(1);
    });
  });

  describe("edge cases", () => {
    it("should handle events with minimal context", async () => {
      const event: BehaviorEvent = {
        id: "minimal",
        timestamp: Date.now(),
        action: "file:open",
        target: "/file.txt",
        context: {
          hour: 10,
          dayOfWeek: 1,
          timeSinceLastAction: 0,
        },
        success: true,
        metadata: {},
      };

      await expect(engine.recordEvent(event)).resolves.not.toThrow();
    });

    it("should handle rapid successive events", async () => {
      const now = Date.now();
      const promises: Promise<void>[] = [];

      for (let i = 0; i < 10; i++) {
        promises.push(
          engine.recordEvent({
            id: `rapid-${i}`,
            timestamp: now + i,
            action: "file:open",
            target: `/file${i}.txt`,
            context: {
              hour: 10,
              dayOfWeek: 1,
              timeSinceLastAction: 0,
            },
            success: true,
            metadata: {},
          }),
        );
      }

      await Promise.all(promises);

      expect(engine.getStats().totalEvents).toBe(10);
    });

    it("should handle very long patterns", async () => {
      const baseTime = Date.now();

      // Create a long sequence
      for (let i = 0; i < 10; i++) {
        await engine.recordEvent({
          id: `long-${i}`,
          timestamp: baseTime + i * 1000,
          action: "file:open",
          target: `/step${i}.txt`,
          context: {
            hour: 10,
            dayOfWeek: 1,
            timeSinceLastAction: 0,
          },
          success: true,
          metadata: {},
        });
      }

      await engine.forceTraining();

      // Should not crash and should have some patterns
      const patterns = engine.getPatterns();
      expect(patterns).toBeDefined();
    });
  });
});
