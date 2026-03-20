/**
 * MindCore Behavior Learning Engine - Main Engine
 * Feature 3: Behavior Learning Engine - Pattern Recognition and Prediction
 *
 * Uses lightweight Markov chains for behavior prediction
 * No external ML libraries required
 */

import { randomBytes } from "node:crypto";
import type { DataBank } from "../databank/index.js";
import type { ISpatialEventBus, AnySpatialEvent } from "../spatial/index.js";
import type {
  ActionType,
  BehaviorEvent,
  BehaviorContext,
  BehaviorPattern,
  BehaviorPrediction,
  MarkovTransition,
  BehaviorModel,
  BehaviorConfig,
  BehaviorStats,
  PredictionFeedback,
} from "./types.js";

/** Default configuration */
const DEFAULT_CONFIG: BehaviorConfig = {
  minSupport: 0.05, // Pattern must occur 5% of the time
  minConfidence: 0.6, // Prediction confidence threshold
  maxPatternLength: 5,
  sequenceWindow: 5 * 60 * 1000, // 5 minutes
  retrainInterval: 60 * 60 * 1000, // 1 hour
  maxEventHistory: 10000,
};

/** Behavior engine implementation */
export class BehaviorEngine {
  private dataBank: DataBank;
  private eventBus?: ISpatialEventBus;
  private config: BehaviorConfig;
  private isRunning = false;
  private eventHistory: BehaviorEvent[] = [];
  private model: BehaviorModel;
  private lastTrainingTime = 0;
  private retrainTimer?: NodeJS.Timeout;
  private feedbackHistory: PredictionFeedback[] = [];

  constructor(dataBank: DataBank, config?: Partial<BehaviorConfig>, eventBus?: ISpatialEventBus) {
    this.dataBank = dataBank;
    this.eventBus = eventBus;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.model = this.createEmptyModel();
  }

  /**
   * Start behavior learning
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    // Load existing model
    await this.loadModel();

    // Subscribe to spatial events if event bus provided
    if (this.eventBus) {
      this.subscribeToEvents();
    }

    // Set up periodic retraining
    this.retrainTimer = setInterval(() => {
      this.retrainModel().catch((err) => console.error("Behavior model retraining failed:", err));
    }, this.config.retrainInterval);

    this.isRunning = true;
  }

  /**
   * Stop behavior learning
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    if (this.retrainTimer) {
      clearInterval(this.retrainTimer);
      this.retrainTimer = undefined;
    }

    // Save model
    await this.saveModel();

    this.isRunning = false;
  }

  /**
   * Record a user behavior event
   */
  async recordEvent(
    action: ActionType,
    target: string,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    const event: BehaviorEvent = {
      id: this.generateId(),
      timestamp: Date.now(),
      action,
      target,
      context: this.extractContext(),
      success: true,
      metadata,
    };

    // Add to history
    this.eventHistory.push(event);

    // Trim history if needed
    if (this.eventHistory.length > this.config.maxEventHistory) {
      this.eventHistory = this.eventHistory.slice(-this.config.maxEventHistory);
    }

    // Store in DataBank
    const key = `event:${event.timestamp}`;
    await this.dataBank.put("behavior", key, event);

    // Update model incrementally
    this.updateModelIncremental(event);
  }

  /**
   * Predict next actions based on current context
   */
  async predictNextActions(
    context?: Partial<BehaviorContext>,
    limit = 5,
  ): Promise<BehaviorPrediction[]> {
    const currentContext = { ...this.extractContext(), ...context };
    const predictions: BehaviorPrediction[] = [];

    // Get last action
    const lastAction = this.eventHistory[this.eventHistory.length - 1];
    const lastActionKey = lastAction ? `${lastAction.action}:${lastAction.target}` : "START";

    // Query Markov chain for transitions
    const transitions = this.model.transitions
      .filter((t) => t.from === lastActionKey)
      .toSorted((a, b) => b.probability - a.probability)
      .slice(0, limit);

    for (const transition of transitions) {
      const [action, target] = transition.to.split(":");
      predictions.push({
        action: action as ActionType,
        target,
        confidence: transition.probability,
        reason: `Based on ${transition.count} previous occurrences`,
      });
    }

    // Add pattern-based predictions
    const patternPredictions = this.predictFromPatterns(currentContext, limit - predictions.length);
    predictions.push(...patternPredictions);

    // Sort by confidence
    predictions.sort((a, b) => b.confidence - a.confidence);

    return predictions.slice(0, limit);
  }

  /**
   * Get behavior statistics
   */
  getStats(): BehaviorStats {
    const actionCounts: Record<string, number> = {};
    const hourCounts: Record<number, number> = {};

    for (const event of this.eventHistory) {
      const actionKey = `${event.action}:${event.target}`;
      actionCounts[actionKey] = (actionCounts[actionKey] || 0) + 1;
      hourCounts[event.context.hour] = (hourCounts[event.context.hour] || 0) + 1;
    }

    // Find top action
    let topAction = { action: "", count: 0 };
    for (const [action, count] of Object.entries(actionCounts)) {
      if (count > topAction.count) {
        topAction = { action, count };
      }
    }

    // Find peak hour
    let peakHour = { hour: 0, count: 0 };
    for (let hour = 0; hour < 24; hour++) {
      const count = hourCounts[hour] || 0;
      if (count > peakHour.count) {
        peakHour = { hour, count };
      }
    }

    return {
      totalEvents: this.eventHistory.length,
      uniqueActions: Object.keys(actionCounts).length,
      patternCount: this.model.patterns.length,
      accuracy: this.calculateAccuracy(),
      topAction,
      peakHour,
    };
  }

  /**
   * Provide feedback on prediction accuracy
   */
  async provideFeedback(feedback: PredictionFeedback): Promise<void> {
    this.feedbackHistory.push(feedback);

    // Store feedback
    const key = `feedback:${feedback.timestamp}`;
    await this.dataBank.put("behavior", key, feedback);
  }

  /**
   * Get discovered patterns
   */
  getPatterns(): BehaviorPattern[] {
    return this.model.patterns;
  }

  /**
   * Check if engine is running
   */
  isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Create empty model
   */
  private createEmptyModel(): BehaviorModel {
    return {
      version: "1.0.0",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      totalEvents: 0,
      patterns: [],
      transitions: [],
      actionFrequencies: {},
      contextFrequencies: {},
    };
  }

  /**
   * Extract current context
   */
  private extractContext(): BehaviorContext {
    const now = new Date();
    const lastEvent = this.eventHistory[this.eventHistory.length - 1];

    return {
      hour: now.getHours(),
      dayOfWeek: now.getDay(),
      timeSinceLastAction: lastEvent ? now.getTime() - lastEvent.timestamp : 0,
    };
  }

  /**
   * Subscribe to spatial events
   */
  private subscribeToEvents(): void {
    if (!this.eventBus) {
      return;
    }

    // Listen to file events
    this.eventBus.on("file:create", (event: AnySpatialEvent) => {
      this.recordEvent("file:open", (event as { path: string }).path).catch(() => {
        // Ignore errors
      });
    });

    this.eventBus.on("file:change", (event: AnySpatialEvent) => {
      this.recordEvent("file:save", (event as { path: string }).path).catch(() => {
        // Ignore errors
      });
    });

    // Listen to process events
    this.eventBus.on("process:start", (event: AnySpatialEvent) => {
      const appEvent = event as { application: { name: string } };
      this.recordEvent("app:launch", appEvent.application.name).catch(() => {
        // Ignore errors
      });
    });
  }

  /**
   * Update model incrementally with new event
   */
  private updateModelIncremental(event: BehaviorEvent): void {
    const actionKey = `${event.action}:${event.target}`;

    // Update action frequencies
    this.model.actionFrequencies[actionKey] = (this.model.actionFrequencies[actionKey] || 0) + 1;

    // Update context frequencies
    const contextKey = `hour:${event.context.hour}`;
    this.model.contextFrequencies[contextKey] =
      (this.model.contextFrequencies[contextKey] || 0) + 1;

    // Update Markov chain
    const lastEvent = this.eventHistory[this.eventHistory.length - 2];
    if (lastEvent) {
      const fromKey = `${lastEvent.action}:${lastEvent.target}`;
      const toKey = actionKey;

      const existingTransition = this.model.transitions.find(
        (t) => t.from === fromKey && t.to === toKey,
      );

      if (existingTransition) {
        existingTransition.count++;
      } else {
        this.model.transitions.push({
          from: fromKey,
          to: toKey,
          count: 1,
          probability: 0, // Will be calculated
        });
      }

      // Recalculate probabilities for transitions from this state
      const fromTransitions = this.model.transitions.filter((t) => t.from === fromKey);
      const totalCount = fromTransitions.reduce((sum, t) => sum + t.count, 0);

      for (const transition of fromTransitions) {
        transition.probability = transition.count / totalCount;
      }
    }

    this.model.totalEvents++;
    this.model.updatedAt = Date.now();
  }

  /**
   * Retrain model from all historical data
   */
  private async retrainModel(): Promise<void> {
    // Load all events from DataBank
    const keys = await this.dataBank.keys("behavior");
    const eventKeys = keys.filter((k) => k.startsWith("event:"));

    const events: BehaviorEvent[] = [];
    for (const key of eventKeys.slice(-this.config.maxEventHistory)) {
      const event = await this.dataBank.get<BehaviorEvent>("behavior", key);
      if (event) {
        events.push(event);
      }
    }

    // Sort by timestamp
    events.sort((a, b) => a.timestamp - b.timestamp);

    // Mine patterns
    const patterns = this.minePatterns(events);

    // Update model
    this.model.patterns = patterns;
    this.model.totalEvents = events.length;
    this.lastTrainingTime = Date.now();

    // Save model
    await this.saveModel();
  }

  /**
   * Mine patterns from events using frequent sequence mining
   */
  private minePatterns(events: BehaviorEvent[]): BehaviorPattern[] {
    const patterns: BehaviorPattern[] = [];
    const actionSequences: string[][] = [];

    // Build sequences within time windows
    let currentSequence: string[] = [];
    let sequenceStart = 0;

    for (let i = 0; i < events.length; i++) {
      const event = events[i];

      if (currentSequence.length === 0) {
        sequenceStart = event.timestamp;
        currentSequence.push(`${event.action}:${event.target}`);
      } else if (event.timestamp - sequenceStart < this.config.sequenceWindow) {
        currentSequence.push(`${event.action}:${event.target}`);
      } else {
        if (currentSequence.length >= 2) {
          actionSequences.push([...currentSequence]);
        }
        currentSequence = [`${event.action}:${event.target}`];
        sequenceStart = event.timestamp;
      }
    }

    // Count pattern frequencies
    const patternCounts = new Map<string, { count: number; contexts: BehaviorContext[] }>();

    for (const sequence of actionSequences) {
      // Extract subsequences
      for (
        let length = 2;
        length <= Math.min(sequence.length, this.config.maxPatternLength);
        length++
      ) {
        for (let i = 0; i <= sequence.length - length; i++) {
          const pattern = sequence.slice(i, i + length).join("->");
          const existing = patternCounts.get(pattern) || { count: 0, contexts: [] };
          existing.count++;
          patternCounts.set(pattern, existing);
        }
      }
    }

    // Filter by support threshold
    const minCount = Math.max(2, events.length * this.config.minSupport);

    for (const [patternStr, data] of patternCounts) {
      if (data.count >= minCount) {
        const pattern = patternStr.split("->");
        patterns.push({
          id: this.generateId(),
          type: "sequence",
          pattern,
          support: data.count / actionSequences.length,
          confidence: data.count / events.length,
          avgInterval: 0, // Could calculate from timestamps
          firstSeen: Date.now(),
          lastSeen: Date.now(),
          typicalContext: {},
        });
      }
    }

    // Sort by confidence
    patterns.sort((a, b) => b.confidence - a.confidence);

    return patterns.slice(0, 100); // Keep top 100 patterns
  }

  /**
   * Predict from discovered patterns
   */
  private predictFromPatterns(context: BehaviorContext, limit: number): BehaviorPrediction[] {
    const predictions: BehaviorPrediction[] = [];

    // Get recent actions
    const recentActions = this.eventHistory.slice(-3).map((e) => `${e.action}:${e.target}`);

    const recentPattern = recentActions.join("->");

    // Find matching patterns
    for (const pattern of this.model.patterns) {
      const patternStr = pattern.pattern.join("->");

      if (patternStr.startsWith(recentPattern) && pattern.pattern.length > recentActions.length) {
        const nextAction = pattern.pattern[recentActions.length];
        const [action, target] = nextAction.split(":");

        predictions.push({
          action: action as ActionType,
          target,
          confidence: pattern.confidence * pattern.support,
          reason: `Pattern match: ${pattern.pattern.slice(0, recentActions.length + 1).join(" → ")}`,
          patternId: pattern.id,
        });
      }
    }

    return predictions.slice(0, limit);
  }

  /**
   * Calculate model accuracy from feedback
   */
  private calculateAccuracy(): number | undefined {
    if (this.feedbackHistory.length === 0) {
      return undefined;
    }

    const correct = this.feedbackHistory.filter((f) => f.correct).length;
    return correct / this.feedbackHistory.length;
  }

  /**
   * Load model from DataBank
   */
  private async loadModel(): Promise<void> {
    const savedModel = await this.dataBank.get<BehaviorModel>("behavior", "model");
    if (savedModel) {
      this.model = savedModel;
    }
  }

  /**
   * Save model to DataBank
   */
  private async saveModel(): Promise<void> {
    await this.dataBank.put("behavior", "model", this.model);
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return randomBytes(8).toString("hex");
  }
}
