/**
 * Emotional Computing - Type Definitions
 *
 * Provides sentiment analysis and emotional context awareness.
 */

/**
 * Emotion types
 */
export enum EmotionType {
  JOY = "joy",
  SADNESS = "sadness",
  ANGER = "anger",
  FEAR = "fear",
  SURPRISE = "surprise",
  DISGUST = "disgust",
  NEUTRAL = "neutral",
  TRUST = "trust",
  ANTICIPATION = "anticipation",
}

/**
 * Sentiment score
 */
export interface SentimentScore {
  /** Overall sentiment (-1 to 1) */
  score: number;
  /** Confidence (0 to 1) */
  confidence: number;
  /** Comparative intensity */
  comparative: number;
}

/**
 * Emotion detection result
 */
export interface EmotionResult {
  /** Primary emotion */
  primary: EmotionType;
  /** All detected emotions with scores */
  emotions: Record<EmotionType, number>;
  /** Sentiment analysis */
  sentiment: SentimentScore;
  /** Intensity (0 to 1) */
  intensity: number;
}

/**
 * Emotional context
 */
export interface EmotionalContext {
  /** Current dominant emotion */
  currentEmotion: EmotionType;
  /** Emotional history */
  history: EmotionSnapshot[];
  /** Mood trend */
  trend: "improving" | "declining" | "stable" | "volatile";
  /** Average sentiment over time */
  averageSentiment: number;
  /** Emotional volatility (0 to 1) */
  volatility: number;
}

/**
 * Emotion snapshot
 */
export interface EmotionSnapshot {
  /** Timestamp */
  timestamp: number;
  /** Detected emotion */
  emotion: EmotionType;
  /** Sentiment score */
  sentiment: number;
  /** Intensity */
  intensity: number;
  /** Source text/context */
  source?: string;
}

/**
 * Emotional profile
 */
export interface EmotionalProfile {
  /** User ID */
  userId: string;
  /** Baseline emotions (typical state) */
  baseline: Record<EmotionType, number>;
  /** Triggers (events -> emotion) */
  triggers: Map<string, EmotionType[]>;
  /** Preferred communication style */
  communicationStyle: CommunicationStyle;
  /** Emotional patterns */
  patterns: EmotionalPattern[];
}

/**
 * Communication style
 */
export interface CommunicationStyle {
  /** Preferred tone */
  tone: "formal" | "casual" | "empathetic" | "direct";
  /** Response length preference */
  verbosity: "concise" | "moderate" | "detailed";
  /** Emoji usage */
  emojiUsage: "none" | "minimal" | "frequent";
  /** Humor preference */
  humor: "none" | "occasional" | "frequent";
}

/**
 * Emotional pattern
 */
export interface EmotionalPattern {
  /** Pattern ID */
  id: string;
  /** Pattern name */
  name: string;
  /** Trigger condition */
  trigger: string;
  /** Resulting emotion */
  result: EmotionType;
  /** Frequency (0 to 1) */
  frequency: number;
  /** Confidence */
  confidence: number;
}

/**
 * Emotion analyzer configuration
 */
export interface EmotionConfig {
  /** History window size */
  historyWindow: number;
  /** Minimum confidence threshold */
  minConfidence: number;
  /** Enable pattern learning */
  enableLearning: boolean;
  /** Emotional baseline update interval (ms) */
  baselineUpdateInterval: number;
  /** Sensitivity (0 to 1) */
  sensitivity: number;
}

/**
 * Text analysis result
 */
export interface TextAnalysisResult {
  /** Original text */
  text: string;
  /** Detected emotion */
  emotion: EmotionResult;
  /** Key phrases */
  keyPhrases: string[];
  /** Entities mentioned */
  entities: string[];
  /** Urgency level (0 to 1) */
  urgency: number;
}

/**
 * Emotional response suggestion
 */
export interface ResponseSuggestion {
  /** Suggested tone */
  tone: string;
  /** Suggested approach */
  approach: string;
  /** Things to avoid */
  avoid: string[];
  /** Things to include */
  include: string[];
  /** Priority level */
  priority: "low" | "medium" | "high";
}

/**
 * Emotion event types
 */
export enum EmotionEventType {
  EMOTION_DETECTED = "emotion_detected",
  SENTIMENT_CHANGED = "sentiment_changed",
  PATTERN_RECOGNIZED = "pattern_recognized",
  BASELINE_UPDATED = "baseline_updated",
  THRESHOLD_EXCEEDED = "threshold_exceeded",
}

/**
 * Emotion event
 */
export interface EmotionEvent {
  /** Event type */
  type: EmotionEventType;
  /** Timestamp */
  timestamp: number;
  /** Event data */
  data: Record<string, unknown>;
}
