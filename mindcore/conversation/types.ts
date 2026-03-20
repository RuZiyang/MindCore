/**
 * Conversation Branching - Type Definitions
 *
 * Provides thread management, branching, and timeline navigation.
 */

/**
 * Conversation node (message)
 */
export interface ConversationNode {
  /** Unique node ID */
  id: string;
  /** Parent node ID (null for root) */
  parentId: string | null;
  /** Child node IDs */
  childrenIds: string[];
  /** Message content */
  content: string;
  /** Message role */
  role: "user" | "assistant" | "system";
  /** Timestamp */
  timestamp: number;
  /** Node metadata */
  metadata: NodeMetadata;
  /** Branch name (if this starts a branch) */
  branchName?: string;
}

/**
 * Node metadata
 */
export interface NodeMetadata {
  /** Model used (for assistant messages) */
  model?: string;
  /** Token count */
  tokens?: number;
  /** Generation time (ms) */
  generationTime?: number;
  /** User feedback */
  feedback?: "positive" | "negative" | null;
  /** Tags */
  tags: string[];
  /** Custom properties */
  properties: Record<string, unknown>;
}

/**
 * Conversation branch
 */
export interface ConversationBranch {
  /** Branch ID */
  id: string;
  /** Branch name */
  name: string;
  /** Root node ID */
  rootNodeId: string;
  /** Current active node ID */
  activeNodeId: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last active timestamp */
  lastActiveAt: number;
  /** Is main branch */
  isMain: boolean;
}

/**
 * Conversation tree
 */
export interface ConversationTree {
  /** Tree ID */
  id: string;
  /** Tree title */
  title: string;
  /** All nodes */
  nodes: Map<string, ConversationNode>;
  /** All branches */
  branches: Map<string, ConversationBranch>;
  /** Main branch ID */
  mainBranchId: string;
  /** Current active branch ID */
  activeBranchId: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last updated timestamp */
  updatedAt: number;
}

/**
 * Timeline position
 */
export interface TimelinePosition {
  /** Branch ID */
  branchId: string;
  /** Node ID */
  nodeId: string;
  /** Position in branch (0-indexed) */
  index: number;
  /** Total nodes in branch */
  total: number;
}

/**
 * Navigation direction
 */
export enum NavigationDirection {
  UP = "up",
  DOWN = "down",
  LEFT = "left",
  RIGHT = "right",
  HOME = "home",
  END = "end",
}

/**
 * Conversation configuration
 */
export interface ConversationConfig {
  /** Maximum branches per tree */
  maxBranches: number;
  /** Maximum nodes per tree */
  maxNodes: number;
  /** Auto-save interval (ms) */
  autoSaveInterval: number;
  /** Enable branching */
  enableBranching: boolean;
  /** Storage path */
  storagePath: string;
}

/**
 * Export format
 */
export interface ConversationExport {
  /** Export version */
  version: string;
  /** Export timestamp */
  exportedAt: number;
  /** Tree data */
  tree: SerializedTree;
}

/**
 * Serialized tree (for storage)
 */
export interface SerializedTree {
  id: string;
  title: string;
  nodes: SerializedNode[];
  branches: SerializedBranch[];
  mainBranchId: string;
  activeBranchId: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Serialized node
 */
export interface SerializedNode {
  id: string;
  parentId: string | null;
  childrenIds: string[];
  content: string;
  role: "user" | "assistant" | "system";
  timestamp: number;
  metadata: NodeMetadata;
  branchName?: string;
}

/**
 * Serialized branch
 */
export interface SerializedBranch {
  id: string;
  name: string;
  rootNodeId: string;
  activeNodeId: string;
  createdAt: number;
  lastActiveAt: number;
  isMain: boolean;
}

/**
 * Search result in conversation
 */
export interface ConversationSearchResult {
  /** Node ID */
  nodeId: string;
  /** Branch ID */
  branchId: string;
  /** Matching content excerpt */
  excerpt: string;
  /** Relevance score */
  score: number;
}

/**
 * Diff result between branches
 */
export interface BranchDiff {
  /** Common ancestor node ID */
  commonAncestorId: string;
  /** Nodes only in branch A */
  onlyInA: string[];
  /** Nodes only in branch B */
  onlyInB: string[];
  /** Different nodes (same position, different content) */
  different: Array<{ nodeIdA: string; nodeIdB: string }>;
}

/**
 * Conversation event types
 */
export enum ConversationEventType {
  NODE_ADDED = "node_added",
  NODE_UPDATED = "node_updated",
  NODE_DELETED = "node_deleted",
  BRANCH_CREATED = "branch_created",
  BRANCH_SWITCHED = "branch_switched",
  BRANCH_MERGED = "branch_merged",
  TREE_SAVED = "tree_saved",
  TREE_LOADED = "tree_loaded",
}

/**
 * Conversation event
 */
export interface ConversationEvent {
  /** Event type */
  type: ConversationEventType;
  /** Event timestamp */
  timestamp: number;
  /** Event data */
  data: Record<string, unknown>;
}
