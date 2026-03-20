/**
 * MindCore Spatial Awareness Engine - Event Bus
 * Feature 1: Spatial Awareness Topology Engine - Unified Event System
 *
 * Simple event bus implementation using Node.js EventEmitter
 * with event history tracking for temporal queries
 */

import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import type { ISpatialEventBus, AnySpatialEvent } from "./types.js";

/** Maximum event history to retain in memory */
const DEFAULT_MAX_HISTORY = 10000;

/** Event bus implementation */
export class SpatialEventBus extends EventEmitter implements ISpatialEventBus {
  private history: AnySpatialEvent[] = [];
  private maxHistory: number;

  constructor(options?: { maxHistory?: number }) {
    super();
    this.maxHistory = options?.maxHistory ?? DEFAULT_MAX_HISTORY;
  }

  /**
   * Generate unique event ID
   */
  private generateId(): string {
    return randomBytes(8).toString("hex");
  }

  /**
   * Emit a spatial event
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  emitEvent(event: any): void {
    const fullEvent: AnySpatialEvent = {
      id: event.id ?? this.generateId(),
      timestamp: event.timestamp ?? Date.now(),
      ...event,
    } as AnySpatialEvent;

    // Add to history
    this.history.push(fullEvent);

    // Trim history if needed
    if (this.history.length > this.maxHistory) {
      this.history = this.history.slice(-this.maxHistory);
    }

    // Emit to listeners
    this.emit(fullEvent.type, fullEvent);
    this.emit("*", fullEvent);
  }

  /**
   * Get event history with optional filtering
   */
  getHistory(options?: { since?: number; type?: string; limit?: number }): AnySpatialEvent[] {
    let events = [...this.history];

    if (options?.since) {
      events = events.filter((e) => e.timestamp >= options.since!);
    }

    if (options?.type) {
      events = events.filter((e) => e.type === options.type);
    }

    // Sort by timestamp descending
    events.sort((a, b) => b.timestamp - a.timestamp);

    if (options?.limit) {
      events = events.slice(0, options.limit);
    }

    return events;
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.history = [];
  }

  /**
   * Get current history size
   */
  getHistorySize(): number {
    return this.history.length;
  }
}

/** Global event bus instance */
let globalEventBus: SpatialEventBus | null = null;

/**
 * Get or create global event bus instance
 */
export function getGlobalEventBus(): SpatialEventBus {
  if (!globalEventBus) {
    globalEventBus = new SpatialEventBus();
  }
  return globalEventBus;
}

/**
 * Reset global event bus (mainly for testing)
 */
export function resetGlobalEventBus(): void {
  globalEventBus = null;
}
