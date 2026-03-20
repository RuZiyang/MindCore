/**
 * MindCore Behavior Learning Engine - Type Definitions
 * Feature 3: Behavior Learning Engine - Second Brain
 */

/**
 * User action types that can be tracked
 */
export type ActionType =
  | "file:open"
  | "file:save"
  | "file:close"
  | "app:switch"
  | "app:launch"
  | "app:quit"
  | "command:execute"
  | "command:accept"
  | "command:reject"
  | "navigate:url"
  | "navigate:folder"
  | "shortcut:use"
  | "copy"
  | "paste"
  | "search"
  | "idle:start"
  | "idle:end";

/**
 * Context features for behavior prediction
 */
export interface BehaviorContext {
  /** Time of day (0-23) */
  hour: number;
  /** Day of week (0-6, 0=Sunday) */
  dayOfWeek: number;
  /** Current location */
  location?: string;
  /** Currently active application */
  activeApp?: string;
  /** Current working directory */
  workingDirectory?: string;
  /** Network SSID */
  networkSsid?: string;
  /** Previous action */
  previousAction?: string;
  /** Time since last action (ms) */
  timeSinceLastAction: number;
}

/**
 * A user behavior event
 */
export interface BehaviorEvent {
  /** Unique event ID */
  id: string;
  /** Timestamp */
  timestamp: number;
  /** Action type */
  action: ActionType;
  /** Action target (file path, app name, etc.) */
  target: string;
  /** Context at time of action */
  context: BehaviorContext;
  /** Duration of action (if applicable) */
  duration?: number;
  /** Success status */
  success: boolean;
  /** Additional metadata */
  metadata: Record<string, unknown>;
}

/**
 * A behavior pattern discovered by analysis
 */
export interface BehaviorPattern {
  /** Pattern ID */
  id: string;
  /** Pattern type */
  type: "sequence" | "temporal" | "contextual";
  /** The pattern (e.g., action sequence) */
  pattern: string[];
  /** Support (frequency) */
  support: number;
  /** Confidence (conditional probability) */
  confidence: number;
  /** Average time between pattern elements */
  avgInterval: number;
  /** When this pattern was first observed */
  firstSeen: number;
  /** When this pattern was last observed */
  lastSeen: number;
  /** Context where this pattern typically occurs */
  typicalContext: Partial<BehaviorContext>;
}

/**
 * A prediction result
 */
export interface BehaviorPrediction {
  /** Predicted action */
  action: ActionType;
  /** Predicted target */
  target?: string;
  /** Confidence score (0-1) */
  confidence: number;
  /** Reason for prediction */
  reason: string;
  /** Pattern that generated this prediction */
  patternId?: string;
}

/**
 * Markov chain state transition
 */
export interface MarkovTransition {
  /** From state */
  from: string;
  /** To state */
  to: string;
  /** Transition probability */
  probability: number;
  /** Number of times this transition occurred */
  count: number;
}

/**
 * Behavior model stored in DataBank
 */
export interface BehaviorModel {
  /** Model version */
  version: string;
  /** When model was created */
  createdAt: number;
  /** When model was last updated */
  updatedAt: number;
  /** Total events processed */
  totalEvents: number;
  /** Discovered patterns */
  patterns: BehaviorPattern[];
  /** Markov chain transitions */
  transitions: MarkovTransition[];
  /** Action frequency counts */
  actionFrequencies: Record<string, number>;
  /** Context frequency counts */
  contextFrequencies: Record<string, number>;
}

/**
 * Configuration for behavior engine
 */
export interface BehaviorConfig {
  /** Minimum support for pattern mining (0-1) */
  minSupport: number;
  /** Minimum confidence for predictions (0-1) */
  minConfidence: number;
  /** Maximum pattern length */
  maxPatternLength: number;
  /** Window size for sequence mining (ms) */
  sequenceWindow: number;
  /** How often to retrain model (ms) */
  retrainInterval: number;
  /** Maximum events to store in memory */
  maxEventHistory: number;
}

/**
 * Statistics for behavior analysis
 */
export interface BehaviorStats {
  /** Total events recorded */
  totalEvents: number;
  /** Unique actions */
  uniqueActions: number;
  /** Discovered patterns */
  patternCount: number;
  /** Model accuracy (if feedback available) */
  accuracy?: number;
  /** Most frequent action */
  topAction: { action: string; count: number };
  /** Most active hour */
  peakHour: { hour: number; count: number };
}

/**
 * Feedback for prediction accuracy
 */
export interface PredictionFeedback {
  /** Prediction ID */
  predictionId: string;
  /** Whether prediction was correct */
  correct: boolean;
  /** What actually happened */
  actualAction?: string;
  /** Timestamp */
  timestamp: number;
}
