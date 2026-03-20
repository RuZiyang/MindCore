/**
 * Emotional Computing Tests
 *
 * Tests sentiment analysis and emotion detection.
 */

import { describe, it, expect, beforeEach } from "vitest";
import { SentimentAnalyzer } from "./analyzer.js";
import { EmotionType } from "./types.js";

describe("SentimentAnalyzer", () => {
  let analyzer: SentimentAnalyzer;

  beforeEach(() => {
    analyzer = new SentimentAnalyzer();
  });

  describe("analyze", () => {
    it("should detect positive sentiment", () => {
      const result = analyzer.analyze("This is amazing! I love it!");

      expect(result.sentiment.score).toBeGreaterThan(0);
      expect(result.primary).toBe(EmotionType.JOY);
    });

    it("should detect negative sentiment", () => {
      const result = analyzer.analyze("This is terrible. I hate it.");

      expect(result.sentiment.score).toBeLessThan(0);
      expect(result.primary).toBe(EmotionType.SADNESS);
    });

    it("should detect neutral sentiment", () => {
      const result = analyzer.analyze("The weather is cloudy today.");

      expect(result.sentiment.score).toBeCloseTo(0, 1);
    });

    it("should handle negation", () => {
      const result = analyzer.analyze("This is not bad at all.");

      // Negated negative should be less negative or positive
      expect(result.sentiment.score).toBeGreaterThan(-0.5);
    });

    it("should detect emotions from emojis", () => {
      const result = analyzer.analyze("Great job! 😊👍");

      expect(result.sentiment.score).toBeGreaterThan(0);
      expect(result.intensity).toBeGreaterThan(0);
    });

    it("should detect sadness from text", () => {
      const result = analyzer.analyze("I am so sad and disappointed.");

      expect(result.primary).toBe(EmotionType.SADNESS);
      expect(result.emotions[EmotionType.SADNESS]).toBeGreaterThan(0);
    });

    it("should detect anger from text", () => {
      const result = analyzer.analyze("I am furious and angry about this!");

      expect(result.primary).toBe(EmotionType.ANGER);
      expect(result.emotions[EmotionType.ANGER]).toBeGreaterThan(0);
    });

    it("should detect surprise from text", () => {
      const result = analyzer.analyze("Wow! I can't believe it! Amazing!");

      expect(result.emotions[EmotionType.SURPRISE]).toBeGreaterThan(0);
    });

    it("should calculate intensity", () => {
      const lowIntensity = analyzer.analyze("This is good.");
      const highIntensity = analyzer.analyze("THIS IS ABSOLUTELY AMAZING!!!");

      expect(highIntensity.intensity).toBeGreaterThan(lowIntensity.intensity);
    });

    it("should calculate confidence", () => {
      const short = analyzer.analyze("Good.");
      const long = analyzer.analyze("This is really great and wonderful!");

      expect(long.sentiment.confidence).toBeGreaterThanOrEqual(short.sentiment.confidence);
    });
  });

  describe("analyzeText", () => {
    it("should provide full text analysis", () => {
      const result = analyzer.analyzeText("I love this product! It's amazing!");

      expect(result.text).toBe("I love this product! It's amazing!");
      expect(result.emotion).toBeDefined();
      expect(result.keyPhrases).toBeDefined();
      expect(result.entities).toBeDefined();
      expect(result.urgency).toBeDefined();
    });

    it("should extract key phrases", () => {
      const result = analyzer.analyzeText("The quick brown fox jumps over the lazy dog.");

      expect(result.keyPhrases.length).toBeGreaterThan(0);
    });

    it("should extract entities", () => {
      const result = analyzer.analyzeText("John works at Google in New York.");

      expect(result.entities.length).toBeGreaterThan(0);
    });

    it("should detect urgency", () => {
      const urgent = analyzer.analyzeText("This is urgent! Please help immediately!");
      const normal = analyzer.analyzeText("Just a regular question.");

      expect(urgent.urgency).toBeGreaterThan(normal.urgency);
    });
  });

  describe("getContext", () => {
    it("should return neutral context for empty history", () => {
      const context = analyzer.getContext([]);

      expect(context.currentEmotion).toBe(EmotionType.NEUTRAL);
      expect(context.trend).toBe("stable");
      expect(context.averageSentiment).toBe(0);
    });

    it("should calculate context from history", () => {
      const history = [
        { timestamp: 1, emotion: EmotionType.JOY, sentiment: 0.8, intensity: 0.6 },
        { timestamp: 2, emotion: EmotionType.JOY, sentiment: 0.7, intensity: 0.5 },
        { timestamp: 3, emotion: EmotionType.SADNESS, sentiment: -0.5, intensity: 0.4 },
      ];

      const context = analyzer.getContext(history);

      expect(context.currentEmotion).toBe(EmotionType.SADNESS);
      expect(context.averageSentiment).toBeGreaterThan(0);
    });

    it("should detect improving trend", () => {
      const history = [
        { timestamp: 1, emotion: EmotionType.SADNESS, sentiment: -0.8, intensity: 0.6 },
        { timestamp: 2, emotion: EmotionType.NEUTRAL, sentiment: -0.2, intensity: 0.4 },
        { timestamp: 3, emotion: EmotionType.JOY, sentiment: 0.5, intensity: 0.5 },
      ];

      const context = analyzer.getContext(history);

      expect(context.trend).toBe("improving");
    });

    it("should detect declining trend", () => {
      const history = [
        { timestamp: 1, emotion: EmotionType.JOY, sentiment: 0.8, intensity: 0.6 },
        { timestamp: 2, emotion: EmotionType.NEUTRAL, sentiment: 0.2, intensity: 0.4 },
        { timestamp: 3, emotion: EmotionType.SADNESS, sentiment: -0.5, intensity: 0.5 },
      ];

      const context = analyzer.getContext(history);

      expect(context.trend).toBe("declining");
    });

    it("should calculate volatility", () => {
      const volatile = [
        { timestamp: 1, emotion: EmotionType.JOY, sentiment: 0.9, intensity: 0.6 },
        { timestamp: 2, emotion: EmotionType.SADNESS, sentiment: -0.8, intensity: 0.7 },
        { timestamp: 3, emotion: EmotionType.ANGER, sentiment: -0.7, intensity: 0.8 },
        { timestamp: 4, emotion: EmotionType.JOY, sentiment: 0.9, intensity: 0.6 },
      ];

      const context = analyzer.getContext(volatile);

      expect(context.trend).toBe("volatile");
      expect(context.volatility).toBeGreaterThan(0);
    });
  });

  describe("edge cases", () => {
    it("should handle empty text", () => {
      const result = analyzer.analyze("");

      expect(result.sentiment.score).toBe(0);
      expect(result.primary).toBe(EmotionType.NEUTRAL);
    });

    it("should handle very long text", () => {
      const longText = "Great! ".repeat(100);
      const result = analyzer.analyze(longText);

      expect(result.sentiment.score).toBeGreaterThan(0);
    });

    it("should handle mixed emotions", () => {
      const result = analyzer.analyze("I'm happy but also a bit sad.");

      expect(result.emotions[EmotionType.JOY]).toBeGreaterThan(0);
      expect(result.emotions[EmotionType.SADNESS]).toBeGreaterThan(0);
    });

    it("should handle multiple emojis", () => {
      const result = analyzer.analyze("😀😃😄😁😊");

      expect(result.sentiment.score).toBeGreaterThan(0);
    });
  });
});
