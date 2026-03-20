/**
 * Behavior Learning Engine - Public API
 *
 * Provides behavior pattern recognition, prediction, and learning capabilities.
 * Integrates with Spatial Engine for context-aware predictions.
 */

export {
  ActionType,
  BehaviorContext,
  BehaviorEvent,
  BehaviorPattern,
  BehaviorPrediction,
  BehaviorModel,
  BehaviorEngineConfig,
  BehaviorStatistics,
  PatternFeedback,
} from "./types.js";

export { BehaviorEngine } from "./engine.js";
