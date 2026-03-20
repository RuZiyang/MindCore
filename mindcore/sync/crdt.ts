/**
 * Cross-Platform Sync - CRDT Implementation
 *
 * Lightweight CRDT (Conflict-free Replicated Data Type) implementation
 * for real-time collaborative editing without external dependencies.
 */

import { randomUUID } from "node:crypto";
import type { SyncOperation, SyncDocumentType } from "./types.js";

/**
 * LWW (Last Write Wins) Register
 * A simple CRDT that keeps the value with the highest timestamp
 */
export class LWWRegister<T> {
  private value: T;
  private timestamp: number;
  private peerId: string;

  constructor(initialValue: T, peerId: string) {
    this.value = initialValue;
    this.timestamp = Date.now();
    this.peerId = peerId;
  }

  /**
   * Set value with automatic timestamp
   */
  set(value: T, timestamp?: number): void {
    const newTimestamp = timestamp ?? Date.now();
    if (newTimestamp >= this.timestamp) {
      this.value = value;
      this.timestamp = newTimestamp;
    }
  }

  /**
   * Get current value
   */
  get(): T {
    return this.value;
  }

  /**
   * Get metadata
   */
  getMetadata(): { timestamp: number; peerId: string } {
    return { timestamp: this.timestamp, peerId: this.peerId };
  }

  /**
   * Merge with another register
   */
  merge(other: LWWRegister<T>): void {
    if (other.timestamp > this.timestamp) {
      this.value = other.value;
      this.timestamp = other.timestamp;
      this.peerId = other.peerId;
    }
  }

  /**
   * Serialize to JSON
   */
  serialize(): string {
    return JSON.stringify({
      value: this.value,
      timestamp: this.timestamp,
      peerId: this.peerId,
    });
  }

  /**
   * Deserialize from JSON
   */
  static deserialize<T>(json: string): LWWRegister<T> {
    const data = JSON.parse(json);
    const reg = new LWWRegister<T>(data.value, data.peerId);
    reg.set(data.value, data.timestamp);
    return reg;
  }
}

/**
 * G-Set (Grow-Only Set)
 * A set that only grows, never shrinks
 */
export class GSet<T> {
  private elements: Set<T> = new Set();

  /**
   * Add element
   */
  add(element: T): void {
    this.elements.add(element);
  }

  /**
   * Check if contains element
   */
  has(element: T): boolean {
    return this.elements.has(element);
  }

  /**
   * Get all elements
   */
  values(): T[] {
    return Array.from(this.elements);
  }

  /**
   * Get size
   */
  size(): number {
    return this.elements.size;
  }

  /**
   * Merge with another G-Set
   */
  merge(other: GSet<T>): void {
    for (const elem of other.elements) {
      this.elements.add(elem);
    }
  }

  /**
   * Serialize to JSON
   */
  serialize(): string {
    return JSON.stringify(Array.from(this.elements));
  }

  /**
   * Deserialize from JSON
   */
  static deserialize<T>(json: string): GSet<T> {
    const set = new GSet<T>();
    const elements: T[] = JSON.parse(json);
    for (const elem of elements) {
      set.add(elem);
    }
    return set;
  }
}

/**
 * OR-Set (Observed-Removed Set)
 * A set that supports both add and remove operations
 */
export class ORSet<T> {
  private elements: Map<T, string> = new Map(); // element -> unique tag
  private tombstones: Set<string> = new Set(); // removed tags

  /**
   * Add element with unique tag
   */
  add(element: T): string {
    const tag = randomUUID();
    this.elements.set(element, tag);
    return tag;
  }

  /**
   * Remove element (adds tag to tombstones)
   */
  remove(element: T): void {
    const tag = this.elements.get(element);
    if (tag) {
      this.tombstones.add(tag);
      this.elements.delete(element);
    }
  }

  /**
   * Check if contains element
   */
  has(element: T): boolean {
    return this.elements.has(element);
  }

  /**
   * Get all elements
   */
  values(): T[] {
    return Array.from(this.elements.keys());
  }

  /**
   * Get size
   */
  size(): number {
    return this.elements.size;
  }

  /**
   * Merge with another OR-Set
   */
  merge(other: ORSet<T>): void {
    // Merge elements
    for (const [elem, tag] of other.elements) {
      if (!this.tombstones.has(tag)) {
        this.elements.set(elem, tag);
      }
    }

    // Merge tombstones
    for (const tag of other.tombstones) {
      this.tombstones.add(tag);
      // Remove any element with this tag
      for (const [elem, elemTag] of this.elements) {
        if (elemTag === tag) {
          this.elements.delete(elem);
        }
      }
    }
  }

  /**
   * Serialize to JSON
   */
  serialize(): string {
    return JSON.stringify({
      elements: Array.from(this.elements.entries()),
      tombstones: Array.from(this.tombstones),
    });
  }

  /**
   * Deserialize from JSON
   */
  static deserialize<T>(json: string): ORSet<T> {
    const set = new ORSet<T>();
    const data = JSON.parse(json);
    set.elements = new Map(data.elements);
    set.tombstones = new Set(data.tombstones);
    return set;
  }
}

/**
 * LWW-Element-Set
 * Combines add-set and remove-set with timestamps
 */
export class LWWElemSet<T> {
  private addSet: Map<T, number> = new Map(); // element -> timestamp
  private removeSet: Map<T, number> = new Map(); // element -> timestamp

  /**
   * Add element
   */
  add(element: T, timestamp?: number): void {
    const ts = timestamp ?? Date.now();
    const existing = this.addSet.get(element);
    if (!existing || ts > existing) {
      this.addSet.set(element, ts);
    }
  }

  /**
   * Remove element
   */
  remove(element: T, timestamp?: number): void {
    const ts = timestamp ?? Date.now();
    const existing = this.removeSet.get(element);
    if (!existing || ts > existing) {
      this.removeSet.set(element, ts);
    }
  }

  /**
   * Check if contains element
   */
  has(element: T): boolean {
    const addTime = this.addSet.get(element) ?? 0;
    const removeTime = this.removeSet.get(element) ?? 0;
    return addTime > removeTime;
  }

  /**
   * Get all elements
   */
  values(): T[] {
    const result: T[] = [];
    for (const [elem] of this.addSet) {
      if (this.has(elem)) {
        result.push(elem);
      }
    }
    return result;
  }

  /**
   * Get size
   */
  size(): number {
    return this.values().length;
  }

  /**
   * Merge with another LWW-Element-Set
   */
  merge(other: LWWElemSet<T>): void {
    // Merge add sets
    for (const [elem, ts] of other.addSet) {
      const existing = this.addSet.get(elem);
      if (!existing || ts > existing) {
        this.addSet.set(elem, ts);
      }
    }

    // Merge remove sets
    for (const [elem, ts] of other.removeSet) {
      const existing = this.removeSet.get(elem);
      if (!existing || ts > existing) {
        this.removeSet.set(elem, ts);
      }
    }
  }

  /**
   * Serialize to JSON
   */
  serialize(): string {
    return JSON.stringify({
      addSet: Array.from(this.addSet.entries()),
      removeSet: Array.from(this.removeSet.entries()),
    });
  }

  /**
   * Deserialize from JSON
   */
  static deserialize<T>(json: string): LWWElemSet<T> {
    const set = new LWWElemSet<T>();
    const data = JSON.parse(json);
    set.addSet = new Map(data.addSet);
    set.removeSet = new Map(data.removeSet);
    return set;
  }
}

/**
 * CRDT Map
 * A map with LWW semantics for each key
 */
export class CRDTMap<V> {
  private data: Map<string, LWWRegister<V>> = new Map();
  private peerId: string;

  constructor(peerId: string) {
    this.peerId = peerId;
  }

  /**
   * Set value for key
   */
  set(key: string, value: V): void {
    const existing = this.data.get(key);
    if (existing) {
      existing.set(value);
    } else {
      const reg = new LWWRegister<V>(value, this.peerId);
      this.data.set(key, reg);
    }
  }

  /**
   * Get value for key
   */
  get(key: string): V | undefined {
    return this.data.get(key)?.get();
  }

  /**
   * Check if has key
   */
  has(key: string): boolean {
    return this.data.has(key);
  }

  /**
   * Delete key
   */
  delete(key: string): void {
    this.data.delete(key);
  }

  /**
   * Get all keys
   */
  keys(): string[] {
    return Array.from(this.data.keys());
  }

  /**
   * Get all entries
   */
  entries(): Array<[string, V]> {
    const result: Array<[string, V]> = [];
    for (const [key, reg] of this.data) {
      result.push([key, reg.get()]);
    }
    return result;
  }

  /**
   * Merge with another CRDT Map
   */
  merge(other: CRDTMap<V>): void {
    for (const [key, otherReg] of other.data) {
      const thisReg = this.data.get(key);
      if (thisReg) {
        thisReg.merge(otherReg);
      } else {
        this.data.set(key, LWWRegister.deserialize<V>(otherReg.serialize()));
      }
    }
  }

  /**
   * Serialize to JSON
   */
  serialize(): string {
    const obj: Record<string, string> = {};
    for (const [key, reg] of this.data) {
      obj[key] = reg.serialize();
    }
    return JSON.stringify(obj);
  }

  /**
   * Deserialize from JSON
   */
  static deserialize<V>(json: string, peerId: string): CRDTMap<V> {
    const map = new CRDTMap<V>(peerId);
    const obj: Record<string, string> = JSON.parse(json);
    for (const [key, regJson] of Object.entries(obj)) {
      map.data.set(key, LWWRegister.deserialize<V>(regJson));
    }
    return map;
  }
}

/**
 * Vector Clock for operation ordering
 */
export class VectorClock {
  private clock: Map<string, number> = new Map();

  /**
   * Increment local clock
   */
  increment(peerId: string): void {
    const current = this.clock.get(peerId) ?? 0;
    this.clock.set(peerId, current + 1);
  }

  /**
   * Get clock value for peer
   */
  get(peerId: string): number {
    return this.clock.get(peerId) ?? 0;
  }

  /**
   * Merge with another vector clock
   */
  merge(other: VectorClock): void {
    for (const [peer, time] of other.clock) {
      const current = this.clock.get(peer) ?? 0;
      if (time > current) {
        this.clock.set(peer, time);
      }
    }
  }

  /**
   * Compare with another vector clock
   * Returns: -1 (this < other), 0 (concurrent/equal), 1 (this > other)
   */
  compare(other: VectorClock): number {
    let hasGreater = false;
    let hasLess = false;

    const allPeers = new Set([...this.clock.keys(), ...other.clock.keys()]);

    for (const peer of allPeers) {
      const thisTime = this.clock.get(peer) ?? 0;
      const otherTime = other.clock.get(peer) ?? 0;

      if (thisTime > otherTime) {
        hasGreater = true;
      } else if (thisTime < otherTime) {
        hasLess = true;
      }
    }

    if (hasGreater && !hasLess) {
      return 1;
    } else if (hasLess && !hasGreater) {
      return -1;
    } else {
      return 0;
    }
  }

  /**
   * Serialize to JSON
   */
  serialize(): string {
    return JSON.stringify(Object.fromEntries(this.clock));
  }

  /**
   * Deserialize from JSON
   */
  static deserialize(json: string): VectorClock {
    const vc = new VectorClock();
    const obj: Record<string, number> = JSON.parse(json);
    vc.clock = new Map(Object.entries(obj));
    return vc;
  }

  /**
   * Get clock as object
   */
  toObject(): Record<string, number> {
    return Object.fromEntries(this.clock);
  }
}

/**
 * Document wrapper for sync
 */
export class SyncDocument<T extends Record<string, unknown>> {
  id: string;
  type: SyncDocumentType;
  private data: CRDTMap<unknown>;
  private vectorClock: VectorClock;
  private peerId: string;
  private version: number = 0;

  constructor(id: string, type: SyncDocumentType, peerId: string, initialData?: T) {
    this.id = id;
    this.type = type;
    this.peerId = peerId;
    this.data = new CRDTMap<unknown>(peerId);
    this.vectorClock = new VectorClock();

    if (initialData) {
      for (const [key, value] of Object.entries(initialData)) {
        this.data.set(key, value);
      }
    }
  }

  /**
   * Get value
   */
  get<K extends keyof T>(key: K): T[K] | undefined {
    return this.data.get(key as string) as T[K] | undefined;
  }

  /**
   * Set value
   */
  set<K extends keyof T>(key: K, value: T[K]): void {
    this.data.set(key as string, value);
    this.vectorClock.increment(this.peerId);
    this.version++;
  }

  /**
   * Get all data
   */
  getState(): T {
    const state: Record<string, unknown> = {};
    for (const [key, value] of this.data.entries()) {
      state[key] = value;
    }
    return state as T;
  }

  /**
   * Apply remote operation
   */
  applyOperation(operation: SyncOperation): void {
    if (operation.type === "update" || operation.type === "insert") {
      const data = operation.data as Record<string, unknown>;
      for (const [key, value] of Object.entries(data)) {
        this.data.set(key, value);
      }
    } else if (operation.type === "delete") {
      const keys = operation.data as string[];
      for (const key of keys) {
        this.data.delete(key);
      }
    }

    // Merge vector clocks
    const remoteClock = VectorClock.deserialize(JSON.stringify(operation.vectorClock));
    this.vectorClock.merge(remoteClock);
    this.version++;
  }

  /**
   * Generate operation from current state
   */
  generateOperation(type: string, data: unknown): SyncOperation {
    this.vectorClock.increment(this.peerId);

    return {
      id: randomUUID(),
      documentType: this.type,
      documentId: this.id,
      type: type as "insert" | "update" | "delete" | "merge",
      data,
      timestamp: Date.now(),
      origin: this.peerId,
      vectorClock: this.vectorClock.toObject(),
    };
  }

  /**
   * Merge with another document
   */
  merge(other: SyncDocument<T>): void {
    this.data.merge(other.data);
    this.vectorClock.merge(other.vectorClock);
    this.version++;
  }

  /**
   * Get current version
   */
  getVersion(): number {
    return this.version;
  }

  /**
   * Serialize document
   */
  serialize(): Uint8Array {
    const json = JSON.stringify({
      id: this.id,
      type: this.type,
      data: this.data.serialize(),
      vectorClock: this.vectorClock.serialize(),
      version: this.version,
    });
    return new TextEncoder().encode(json);
  }

  /**
   * Deserialize document
   */
  static deserialize<T extends Record<string, unknown>>(
    data: Uint8Array,
    peerId: string,
  ): SyncDocument<T> {
    const json = new TextDecoder().decode(data);
    const obj = JSON.parse(json);

    const doc = new SyncDocument<T>(obj.id, obj.type, peerId);
    doc.data = CRDTMap.deserialize<unknown>(obj.data, peerId);
    doc.vectorClock = VectorClock.deserialize(obj.vectorClock);
    doc.version = obj.version;

    return doc;
  }
}
