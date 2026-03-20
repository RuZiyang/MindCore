/**
 * User Knowledge Base - Public API
 *
 * Provides vector-based knowledge storage and semantic search.
 */

export {
  KnowledgeEntry,
  ContentType,
  EntryMetadata,
  SourceInfo,
  SearchQuery,
  SearchResult,
  KnowledgeConfig,
  KnowledgeNode,
  KnowledgeEdge,
  RelationType,
  KnowledgeGraph,
  IndexStats,
  KnowledgeExport,
  SemanticCluster,
  KnowledgeEventType,
  KnowledgeEvent,
} from "./types.js";

export {
  EmbeddingGenerator,
  StatisticalEmbedding,
  HashEmbedding,
  EmbeddingManager,
} from "./embeddings.js";

export { KnowledgeEngine } from "./engine.js";
