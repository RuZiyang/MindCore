/**
 * Conversation Branching - Public API
 *
 * Provides thread management, branching, and timeline navigation.
 */

export {
  ConversationNode,
  NodeMetadata,
  ConversationBranch,
  ConversationTree,
  TimelinePosition,
  NavigationDirection,
  ConversationConfig,
  ConversationExport,
  SerializedTree,
  SerializedNode,
  SerializedBranch,
  ConversationSearchResult,
  BranchDiff,
  ConversationEventType,
  ConversationEvent,
} from "./types.js";

export { ConversationEngine } from "./engine.js";
