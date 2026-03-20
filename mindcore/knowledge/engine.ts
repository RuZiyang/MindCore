/**
 * User Knowledge Base Engine
 *
 * Core implementation for vector-based knowledge storage and semantic search.
 * Manages entries, embeddings, and knowledge graph.
 */

import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { writeFile, readFile, mkdir, access, unlink } from "node:fs/promises";
import { join } from "node:path";
import { EmbeddingManager } from "./embeddings.js";
import {
  KnowledgeEntry,
  KnowledgeConfig,
  SearchQuery,
  SearchResult,
  KnowledgeGraph,
  KnowledgeNode,
  KnowledgeEdge,
  IndexStats,
  KnowledgeExport,
  SemanticCluster,
  ContentType,
  RelationType,
  KnowledgeEventType,
  KnowledgeEvent,
} from "./types.js";

/**
 * Default configuration
 */
const DEFAULT_CONFIG: Partial<KnowledgeConfig> = {
  embeddingDimension: 384,
  maxEntries: 10000,
  defaultSearchLimit: 10,
  similarityThreshold: 0.7,
  autoIndex: true,
  indexIntervalMinutes: 60,
};

/**
 * Knowledge base engine
 */
export class KnowledgeEngine extends EventEmitter {
  private config: KnowledgeConfig;
  private entries: Map<string, KnowledgeEntry> = new Map();
  private embeddingManager: EmbeddingManager;
  private graph: KnowledgeGraph = { nodes: [], edges: [], updatedAt: Date.now() };
  private stats: IndexStats = {
    totalEntries: 0,
    totalVectors: 0,
    indexSize: 0,
    lastIndexedAt: null,
    avgEmbeddingTime: 0,
    avgSearchTime: 0,
  };
  private indexTimer: NodeJS.Timeout | null = null;

  constructor(config: Partial<KnowledgeConfig>) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config } as KnowledgeConfig;
    this.embeddingManager = new EmbeddingManager(this.config.embeddingDimension);
  }

  /**
   * Initialize knowledge base
   */
  async initialize(): Promise<void> {
    await mkdir(this.config.storagePath, { recursive: true });
    await this.loadData();

    if (this.config.autoIndex) {
      this.startAutoIndex();
    }

    this.emit("ready");
  }

  /**
   * Add a knowledge entry
   */
  async addEntry(
    content: string,
    options: {
      contentType?: ContentType;
      title?: string;
      tags?: string[];
      category?: string;
      source?: { type: "file" | "url" | "conversation" | "manual"; path: string };
    } = {},
  ): Promise<KnowledgeEntry> {
    const id = randomUUID();
    const now = Date.now();

    // Generate embedding
    const startTime = Date.now();
    const embedding = await this.embeddingManager.generate(content);
    const embeddingTime = Date.now() - startTime;

    // Update average embedding time
    this.stats.avgEmbeddingTime =
      (this.stats.avgEmbeddingTime * this.entries.size + embeddingTime) / (this.entries.size + 1);

    const entry: KnowledgeEntry = {
      id,
      content,
      contentType: options.contentType ?? ContentType.TEXT,
      embedding,
      metadata: {
        title: options.title,
        tags: options.tags ?? [],
        category: options.category,
        properties: {},
      },
      createdAt: now,
      updatedAt: now,
      source: options.source,
    };

    this.entries.set(id, entry);
    this.stats.totalEntries = this.entries.size;
    this.stats.totalVectors = this.entries.size;

    await this.saveData();
    this.updateGraph();

    this.emitEvent(KnowledgeEventType.ENTRY_ADDED, { entry });

    return entry;
  }

  /**
   * Update an existing entry
   */
  async updateEntry(
    id: string,
    updates: Partial<Pick<KnowledgeEntry, "content" | "metadata">>,
  ): Promise<KnowledgeEntry | null> {
    const entry = this.entries.get(id);
    if (!entry) {
      return null;
    }

    if (updates.content) {
      entry.content = updates.content;
      entry.embedding = await this.embeddingManager.generate(updates.content);
    }

    if (updates.metadata) {
      entry.metadata = { ...entry.metadata, ...updates.metadata };
    }

    entry.updatedAt = Date.now();

    await this.saveData();
    this.updateGraph();

    this.emitEvent(KnowledgeEventType.ENTRY_UPDATED, { entry });

    return entry;
  }

  /**
   * Delete an entry
   */
  async deleteEntry(id: string): Promise<boolean> {
    const existed = this.entries.delete(id);
    if (existed) {
      this.stats.totalEntries = this.entries.size;
      await this.saveData();
      this.updateGraph();
      this.emitEvent(KnowledgeEventType.ENTRY_DELETED, { entryId: id });
    }
    return existed;
  }

  /**
   * Get entry by ID
   */
  getEntry(id: string): KnowledgeEntry | null {
    return this.entries.get(id) ?? null;
  }

  /**
   * List all entries
   */
  listEntries(
    options: { contentType?: ContentType; tags?: string[]; category?: string } = {},
  ): KnowledgeEntry[] {
    let entries = Array.from(this.entries.values());

    if (options.contentType) {
      entries = entries.filter((e) => e.contentType === options.contentType);
    }

    if (options.tags && options.tags.length > 0) {
      entries = entries.filter((e) => options.tags!.some((tag) => e.metadata.tags.includes(tag)));
    }

    if (options.category) {
      entries = entries.filter((e) => e.metadata.category === options.category);
    }

    return entries.toSorted((a, b) => b.updatedAt - a.updatedAt);
  }

  /**
   * Semantic search
   */
  async search(query: SearchQuery): Promise<SearchResult[]> {
    const startTime = Date.now();

    const queryEmbedding = await this.embeddingManager.generate(query.query);
    const limit = query.limit ?? this.config.defaultSearchLimit;
    const threshold = query.threshold ?? this.config.similarityThreshold;

    // Filter entries
    let candidates = Array.from(this.entries.values());

    if (query.contentType) {
      candidates = candidates.filter((e) => e.contentType === query.contentType);
    }

    if (query.tags && query.tags.length > 0) {
      candidates = candidates.filter((e) =>
        query.tags!.some((tag) => e.metadata.tags.includes(tag)),
      );
    }

    if (query.category) {
      candidates = candidates.filter((e) => e.metadata.category === query.category);
    }

    // Calculate similarities
    const results: SearchResult[] = [];
    for (const entry of candidates) {
      if (!entry.embedding) {
        continue;
      }

      const score = EmbeddingManager.cosineSimilarity(queryEmbedding, entry.embedding);
      if (score >= threshold) {
        results.push({
          entry,
          score,
          excerpt: this.generateExcerpt(entry.content, query.query),
        });
      }
    }

    // Sort by score and limit
    const sorted = results.toSorted((a, b) => b.score - a.score).slice(0, limit);

    // Update stats
    const searchTime = Date.now() - startTime;
    this.stats.avgSearchTime =
      (this.stats.avgSearchTime * (this.stats.totalEntries - 1) + searchTime) /
      this.stats.totalEntries;

    this.emitEvent(KnowledgeEventType.SEARCH_PERFORMED, {
      query: query.query,
      resultsCount: sorted.length,
    });

    return sorted;
  }

  /**
   * Find similar entries
   */
  async findSimilar(entryId: string, limit: number = 5): Promise<SearchResult[]> {
    const entry = this.entries.get(entryId);
    if (!entry || !entry.embedding) {
      return [];
    }

    const results: SearchResult[] = [];
    for (const other of this.entries.values()) {
      if (other.id === entryId || !other.embedding) {
        continue;
      }

      const score = EmbeddingManager.cosineSimilarity(entry.embedding, other.embedding);
      if (score >= this.config.similarityThreshold) {
        results.push({ entry: other, score });
      }
    }

    return results.toSorted((a, b) => b.score - a.score).slice(0, limit);
  }

  /**
   * Get knowledge graph
   */
  getGraph(): KnowledgeGraph {
    return { ...this.graph };
  }

  /**
   * Get index statistics
   */
  getStats(): IndexStats {
    return { ...this.stats };
  }

  /**
   * Export knowledge base
   */
  async export(): Promise<KnowledgeExport> {
    return {
      version: "1.0",
      exportedAt: Date.now(),
      entries: Array.from(this.entries.values()),
      graph: this.graph,
    };
  }

  /**
   * Import knowledge base
   */
  async import(data: KnowledgeExport): Promise<{ added: number; updated: number }> {
    let added = 0;
    let updated = 0;

    for (const entry of data.entries) {
      if (this.entries.has(entry.id)) {
        this.entries.set(entry.id, entry);
        updated++;
      } else {
        this.entries.set(entry.id, entry);
        added++;
      }
    }

    if (data.graph) {
      this.graph = data.graph;
    }

    this.stats.totalEntries = this.entries.size;
    await this.saveData();

    return { added, updated };
  }

  /**
   * Create semantic clusters
   */
  async cluster(k: number = 5): Promise<SemanticCluster[]> {
    const entries = Array.from(this.entries.values()).filter((e) => e.embedding);
    if (entries.length < k) {
      return [];
    }

    // Simple k-means clustering
    const clusters = this.kMeans(
      entries.map((e) => ({ id: e.id, vector: e.embedding! })),
      k,
    );

    return clusters.map((c) => ({
      id: randomUUID(),
      label: `Cluster ${c.id}`,
      entries: c.points.map((p) => p.id),
      centroid: c.centroid,
      cohesion: c.cohesion,
    }));
  }

  /**
   * Dispose and cleanup
   */
  async dispose(): Promise<void> {
    this.stopAutoIndex();
    this.removeAllListeners();
  }

  /**
   * Generate excerpt highlighting query terms
   */
  private generateExcerpt(content: string, query: string): string {
    const maxLength = 200;
    const queryTerms = query.toLowerCase().split(/\s+/);

    // Find best matching position
    let bestPos = 0;
    let bestScore = 0;

    const words = content.split(/\s+/);
    for (let i = 0; i < words.length; i++) {
      let score = 0;
      for (let j = i; j < Math.min(i + 20, words.length); j++) {
        if (queryTerms.some((term) => words[j].toLowerCase().includes(term))) {
          score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestPos = i;
      }
    }

    // Extract excerpt
    const start = Math.max(0, bestPos - 5);
    const end = Math.min(words.length, start + 30);
    let excerpt = words.slice(start, end).join(" ");

    if (start > 0) {
      excerpt = "..." + excerpt;
    }
    if (end < words.length) {
      excerpt = excerpt + "...";
    }

    return excerpt;
  }

  /**
   * Update knowledge graph
   */
  private updateGraph(): void {
    const nodes: KnowledgeNode[] = [];
    const edges: KnowledgeEdge[] = [];
    const entries = Array.from(this.entries.values());

    // Create nodes
    for (const entry of entries) {
      nodes.push({
        id: entry.id,
        label: entry.metadata.title ?? entry.content.slice(0, 50),
        type: entry.contentType,
        related: [],
        centrality: 0,
      });
    }

    // Create edges based on similarity
    for (let i = 0; i < entries.length; i++) {
      const entry1 = entries[i];
      if (!entry1.embedding) {
        continue;
      }

      for (let j = i + 1; j < entries.length; j++) {
        const entry2 = entries[j];
        if (!entry2.embedding) {
          continue;
        }

        const similarity = EmbeddingManager.cosineSimilarity(entry1.embedding, entry2.embedding);
        if (similarity >= 0.8) {
          edges.push({
            source: entry1.id,
            target: entry2.id,
            relation: RelationType.SIMILAR,
            strength: similarity,
          });

          // Update related nodes
          const node1 = nodes.find((n) => n.id === entry1.id);
          const node2 = nodes.find((n) => n.id === entry2.id);
          if (node1) {
            node1.related.push(entry2.id);
          }
          if (node2) {
            node2.related.push(entry1.id);
          }
        }
      }
    }

    // Calculate centrality (simple degree centrality)
    for (const node of nodes) {
      node.centrality = node.related.length / Math.max(1, nodes.length - 1);
    }

    this.graph = { nodes, edges, updatedAt: Date.now() };
    this.emitEvent(KnowledgeEventType.GRAPH_UPDATED, {
      nodeCount: nodes.length,
      edgeCount: edges.length,
    });
  }

  /**
   * K-means clustering
   */
  private kMeans(
    points: Array<{ id: string; vector: number[] }>,
    k: number,
  ): Array<{
    id: number;
    centroid: number[];
    points: Array<{ id: string; vector: number[] }>;
    cohesion: number;
  }> {
    if (points.length === 0) {
      return [];
    }

    const dimension = points[0].vector.length;

    // Initialize centroids randomly
    const centroids: number[][] = [];
    for (let i = 0; i < k; i++) {
      centroids.push(points[Math.floor(Math.random() * points.length)].vector);
    }

    // Iterate
    for (let iteration = 0; iteration < 20; iteration++) {
      // Assign points to clusters
      const clusters: Array<Array<{ id: string; vector: number[] }>> = Array.from(
        { length: k },
        () => [],
      );

      for (const point of points) {
        let bestCluster = 0;
        let bestDistance = Infinity;

        for (let i = 0; i < k; i++) {
          const dist = EmbeddingManager.euclideanDistance(point.vector, centroids[i]);
          if (dist < bestDistance) {
            bestDistance = dist;
            bestCluster = i;
          }
        }

        clusters[bestCluster].push(point);
      }

      // Update centroids
      for (let i = 0; i < k; i++) {
        if (clusters[i].length > 0) {
          const newCentroid = new Array(dimension).fill(0);
          for (const point of clusters[i]) {
            for (let j = 0; j < dimension; j++) {
              newCentroid[j] += point.vector[j];
            }
          }
          for (let j = 0; j < dimension; j++) {
            newCentroid[j] /= clusters[i].length;
          }
          centroids[i] = newCentroid;
        }
      }
    }

    // Final assignment and cohesion calculation
    const result: Array<{
      id: number;
      centroid: number[];
      points: Array<{ id: string; vector: number[] }>;
      cohesion: number;
    }> = [];

    for (let i = 0; i < k; i++) {
      const clusterPoints: Array<{ id: string; vector: number[] }> = [];
      let totalDistance = 0;

      for (const point of points) {
        const dist = EmbeddingManager.euclideanDistance(point.vector, centroids[i]);
        const minDist = Math.min(
          ...centroids.map((c, idx) =>
            idx === i ? dist : EmbeddingManager.euclideanDistance(point.vector, c),
          ),
        );

        if (minDist === dist) {
          clusterPoints.push(point);
          totalDistance += dist;
        }
      }

      result.push({
        id: i,
        centroid: centroids[i],
        points: clusterPoints,
        cohesion: clusterPoints.length > 0 ? 1 / (1 + totalDistance / clusterPoints.length) : 0,
      });
    }

    return result;
  }

  /**
   * Save data to disk
   */
  private async saveData(): Promise<void> {
    const data = {
      entries: Array.from(this.entries.values()),
      graph: this.graph,
      stats: this.stats,
    };

    const dataPath = join(this.config.storagePath, "knowledge.json");
    await writeFile(dataPath, JSON.stringify(data, null, 2));
  }

  /**
   * Load data from disk
   */
  private async loadData(): Promise<void> {
    try {
      const dataPath = join(this.config.storagePath, "knowledge.json");
      const data = JSON.parse(await readFile(dataPath, "utf-8"));

      if (data.entries) {
        for (const entry of data.entries) {
          this.entries.set(entry.id, entry);
        }
      }

      if (data.graph) {
        this.graph = data.graph;
      }

      if (data.stats) {
        this.stats = data.stats;
      }

      this.stats.totalEntries = this.entries.size;
      this.stats.totalVectors = this.entries.size;
    } catch {
      // No data yet
    }
  }

  /**
   * Start automatic indexing
   */
  private startAutoIndex(): void {
    if (this.indexTimer) {
      return;
    }

    const interval = this.config.indexIntervalMinutes * 60 * 1000;
    this.indexTimer = setInterval(() => {
      this.updateGraph();
    }, interval);
  }

  /**
   * Stop automatic indexing
   */
  private stopAutoIndex(): void {
    if (this.indexTimer) {
      clearInterval(this.indexTimer);
      this.indexTimer = null;
    }
  }

  /**
   * Emit knowledge event
   */
  private emitEvent(type: KnowledgeEventType, data: Record<string, unknown>): void {
    const event: KnowledgeEvent = {
      type,
      timestamp: Date.now(),
      data,
    };
    this.emit("knowledge", event);
  }
}
