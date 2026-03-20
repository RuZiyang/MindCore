/**
 * User Knowledge Base - Type Definitions
 *
 * Provides vector-based knowledge storage and semantic search.
 */

/**
 * Knowledge entry
 */
export interface KnowledgeEntry {
  /** Unique entry ID */
  id: string;
  /** Entry content */
  content: string;
  /** Content type */
  contentType: ContentType;
  /** Vector embedding */
  embedding?: number[];
  /** Metadata */
  metadata: EntryMetadata;
  /** Creation timestamp */
  createdAt: number;
  /** Last updated timestamp */
  updatedAt: number;
  /** Source information */
  source?: SourceInfo;
  /** Relevance score (computed) */
  score?: number;
}

/**
 * Content types
 */
export enum ContentType {
  TEXT = "text",
  CODE = "code",
  URL = "url",
  FILE = "file",
  CONVERSATION = "conversation",
  NOTE = "note",
  DOCUMENT = "document",
}

/**
 * Entry metadata
 */
export interface EntryMetadata {
  /** Title or summary */
  title?: string;
  /** Tags */
  tags: string[];
  /** Category */
  category?: string;
  /** Language (for code) */
  language?: string;
  /** Custom properties */
  properties: Record<string, unknown>;
}

/**
 * Source information
 */
export interface SourceInfo {
  /** Source type */
  type: "file" | "url" | "conversation" | "manual";
  /** Source path or URL */
  path: string;
  /** Line numbers (for files) */
  lineStart?: number;
  lineEnd?: number;
  /** Original context */
  context?: string;
}

/**
 * Search query
 */
export interface SearchQuery {
  /** Query text */
  query: string;
  /** Maximum results */
  limit?: number;
  /** Minimum similarity score */
  threshold?: number;
  /** Filter by content type */
  contentType?: ContentType;
  /** Filter by tags */
  tags?: string[];
  /** Filter by category */
  category?: string;
}

/**
 * Search result
 */
export interface SearchResult {
  /** Matched entry */
  entry: KnowledgeEntry;
  /** Similarity score (0-1) */
  score: number;
  /** Matched excerpt */
  excerpt?: string;
}

/**
 * Knowledge base configuration
 */
export interface KnowledgeConfig {
  /** Storage path */
  storagePath: string;
  /** Embedding dimension */
  embeddingDimension: number;
  /** Maximum entries */
  maxEntries: number;
  /** Default search results limit */
  defaultSearchLimit: number;
  /** Minimum similarity threshold */
  similarityThreshold: number;
  /** Enable automatic indexing */
  autoIndex: boolean;
  /** Index interval in minutes */
  indexIntervalMinutes: number;
  /** Encryption key */
  encryptionKey?: string;
}

/**
 * Knowledge graph node
 */
export interface KnowledgeNode {
  /** Node ID (entry ID) */
  id: string;
  /** Node label */
  label: string;
  /** Node type */
  type: ContentType;
  /** Related node IDs */
  related: string[];
  /** Centrality score */
  centrality: number;
}

/**
 * Knowledge graph edge
 */
export interface KnowledgeEdge {
  /** Source node ID */
  source: string;
  /** Target node ID */
  target: string;
  /** Relationship type */
  relation: RelationType;
  /** Relationship strength (0-1) */
  strength: number;
}

/**
 * Relationship types
 */
export enum RelationType {
  SIMILAR = "similar",
  RELATED = "related",
  REFERENCES = "references",
  CONTAINS = "contains",
  FOLLOWS = "follows",
  TAGGED = "tagged",
}

/**
 * Knowledge graph
 */
export interface KnowledgeGraph {
  /** Graph nodes */
  nodes: KnowledgeNode[];
  /** Graph edges */
  edges: KnowledgeEdge[];
  /** Last updated */
  updatedAt: number;
}

/**
 * Index statistics
 */
export interface IndexStats {
  /** Total entries */
  totalEntries: number;
  /** Total indexed vectors */
  totalVectors: number;
  /** Index size in bytes */
  indexSize: number;
  /** Last index update */
  lastIndexedAt: number | null;
  /** Average embedding time (ms) */
  avgEmbeddingTime: number;
  /** Average search time (ms) */
  avgSearchTime: number;
}

/**
 * Import/Export format
 */
export interface KnowledgeExport {
  /** Export version */
  version: string;
  /** Export timestamp */
  exportedAt: number;
  /** Entries */
  entries: KnowledgeEntry[];
  /** Graph (optional) */
  graph?: KnowledgeGraph;
}

/**
 * Semantic cluster
 */
export interface SemanticCluster {
  /** Cluster ID */
  id: string;
  /** Cluster label */
  label: string;
  /** Entry IDs in cluster */
  entries: string[];
  /** Centroid vector */
  centroid: number[];
  /** Cohesion score */
  cohesion: number;
}

/**
 * Knowledge event types
 */
export enum KnowledgeEventType {
  ENTRY_ADDED = "entry_added",
  ENTRY_UPDATED = "entry_updated",
  ENTRY_DELETED = "entry_deleted",
  INDEX_UPDATED = "index_updated",
  SEARCH_PERFORMED = "search_performed",
  GRAPH_UPDATED = "graph_updated",
}

/**
 * Knowledge event
 */
export interface KnowledgeEvent {
  /** Event type */
  type: KnowledgeEventType;
  /** Event timestamp */
  timestamp: number;
  /** Event data */
  data: Record<string, unknown>;
}
