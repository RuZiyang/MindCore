/**
 * Emotional Computing - Sentiment Analyzer
 *
 * Lightweight sentiment analysis without external dependencies.
 * Uses lexicon-based approach with emoji and pattern matching.
 */

import {
  EmotionType,
  EmotionResult,
  SentimentScore,
  TextAnalysisResult,
  EmotionalContext,
  EmotionSnapshot,
} from "./types.js";

/**
 * Sentiment lexicon
 */
const SENTIMENT_LEXICON: Record<string, number> = {
  // Positive words
  good: 1,
  great: 2,
  excellent: 3,
  amazing: 3,
  wonderful: 3,
  fantastic: 3,
  awesome: 3,
  love: 3,
  like: 1,
  happy: 2,
  joy: 3,
  excited: 2,
  pleased: 2,
  satisfied: 1,
  perfect: 3,
  best: 3,
  beautiful: 2,
  nice: 1,
  thanks: 1,
  thank: 1,
  appreciate: 2,
  helpful: 1,
  success: 2,
  win: 2,
  winning: 2,
  brilliant: 2,
  smart: 1,
  clever: 1,
  funny: 1,
  fun: 2,
  enjoy: 2,
  enjoying: 2,
  recommend: 1,
  easy: 1,
  simple: 1,
  fast: 1,
  quick: 1,
  smooth: 1,

  // Negative words
  bad: -1,
  terrible: -3,
  awful: -3,
  horrible: -3,
  hate: -3,
  dislike: -1,
  sad: -2,
  unhappy: -2,
  angry: -2,
  mad: -2,
  furious: -3,
  annoyed: -1,
  frustrated: -2,
  disappointed: -2,
  disappointing: -2,
  worst: -3,
  ugly: -2,
  stupid: -2,
  dumb: -2,
  difficult: -1,
  hard: -1,
  complicated: -1,
  slow: -1,
  broken: -2,
  error: -1,
  problem: -1,
  issue: -1,
  bug: -1,
  fail: -2,
  failure: -2,
  wrong: -1,
  sorry: -1,
  apologize: -1,
  worry: -1,
  worried: -1,
  anxious: -1,
  nervous: -1,
  scared: -2,
  afraid: -2,
  confused: -1,
  confusing: -1,
  unclear: -1,

  // Intensifiers
  very: 1.5,
  extremely: 2,
  really: 1.5,
  quite: 1.2,
  pretty: 1.2,
  so: 1.3,
  totally: 1.5,
  absolutely: 1.8,
  completely: 1.5,
  definitely: 1.3,
  certainly: 1.2,

  // Negations (will be handled specially)
  not: 0,
  no: 0,
  never: 0,
  neither: 0,
  nor: 0,
  none: 0,
  nothing: 0,
  nobody: 0,
  nowhere: 0,
  hardly: 0,
  barely: 0,
  scarcely: 0,
};

/**
 * Emotion patterns
 */
const EMOTION_PATTERNS: Array<{
  emotion: EmotionType;
  patterns: RegExp[];
  keywords: string[];
}> = [
  {
    emotion: EmotionType.JOY,
    patterns: [/\b(haha|hehe|lol|lmao|rofl)\b/gi],
    keywords: ["happy", "joy", "excited", "glad", "delighted", "cheerful", "elated"],
  },
  {
    emotion: EmotionType.SADNESS,
    patterns: [/:['-]?\(/g, /\b(cry|cried|crying|tears)\b/gi],
    keywords: ["sad", "unhappy", "depressed", "disappointed", "upset", "miserable", "gloomy"],
  },
  {
    emotion: EmotionType.ANGER,
    patterns: [/>:\(/g, /\b(ugh|argh|grr)\b/gi],
    keywords: ["angry", "mad", "furious", "irritated", "annoyed", "frustrated", "outraged"],
  },
  {
    emotion: EmotionType.FEAR,
    patterns: [],
    keywords: ["afraid", "scared", "terrified", "worried", "anxious", "nervous", "panic"],
  },
  {
    emotion: EmotionType.SURPRISE,
    patterns: [/\b(wow|whoa|omg|oh my|unbelievable)\b/gi, /!{2,}/g],
    keywords: ["surprised", "amazed", "astonished", "shocked", "stunned"],
  },
  {
    emotion: EmotionType.TRUST,
    patterns: [],
    keywords: ["trust", "believe", "confident", "sure", "certain", "reliable"],
  },
  {
    emotion: EmotionType.ANTICIPATION,
    patterns: [],
    keywords: ["expect", "hope", "looking forward", "await", "anticipate", "excited for"],
  },
];

/**
 * Emoji sentiment mapping
 */
const EMOJI_SENTIMENT: Record<string, number> = {
  "😀": 2,
  "😃": 2,
  "😄": 2,
  "😁": 2,
  "😊": 2,
  "🙂": 1,
  "😉": 1,
  "😍": 3,
  "🥰": 3,
  "😘": 2,
  "😗": 1,
  "😚": 1,
  "😙": 1,
  "😋": 1,
  "😛": 1,
  "😝": 1,
  "😜": 1,
  "🤪": 1,
  "🤗": 2,
  "🤩": 3,
  "🥳": 3,
  "😎": 1,
  "🤓": 1,
  "🧐": 0,
  "😕": -1,
  "😟": -1,
  "🙁": -1,
  "☹️": -2,
  "😮": 0,
  "😯": 0,
  "😲": 1,
  "😳": -1,
  "🥺": -1,
  "😦": -1,
  "😧": -2,
  "😨": -2,
  "😰": -2,
  "😥": -2,
  "😢": -2,
  "😭": -3,
  "😱": -2,
  "😖": -2,
  "😣": -2,
  "😞": -2,
  "😓": -1,
  "😩": -2,
  "😫": -2,
  "🥱": -1,
  "😤": -2,
  "😡": -3,
  "😠": -3,
  "🤬": -3,
  "😈": -1,
  "👿": -2,
  "💀": -1,
  "☠️": -2,
  "💩": -1,
  "🤡": -1,
  "👹": -1,
  "👺": -1,
  "👻": 0,
  "👽": 0,
  "👾": 0,
  "🤖": 0,
  "😺": 1,
  "😸": 2,
  "😹": 1,
  "😻": 3,
  "😼": 0,
  "😽": 1,
  "🙀": -2,
  "😿": -2,
  "😾": -2,
  "❤️": 3,
  "🧡": 2,
  "💛": 2,
  "💚": 1,
  "💙": 1,
  "💜": 1,
  "🖤": -1,
  "🤍": 1,
  "🤎": 1,
  "💔": -3,
  "❣️": 2,
  "💕": 3,
  "💞": 3,
  "💓": 3,
  "💗": 3,
  "💖": 3,
  "💘": 3,
  "💝": 3,
  "👍": 1,
  "👎": -1,
  "👏": 2,
  "🙌": 2,
  "🤝": 1,
  "🙏": 1,
  "💪": 1,
  "🤞": 1,
  "✌️": 1,
  "🤟": 2,
  "🤘": 1,
  "👌": 1,
  "🤌": 0,
  "🤏": 0,
  "👋": 0,
  "🤚": 0,
  "🖐️": 0,
  "✋": 0,
  "🖖": 0,
  "👇": 0,
  "👆": 0,
  "👉": 0,
  "👈": 0,
  "🙏": 1,
  "💯": 2,
  "✨": 1,
  "🔥": 1,
  "⭐": 2,
  "🌟": 2,
};

/**
 * Sentiment analyzer
 */
export class SentimentAnalyzer {
  /**
   * Analyze sentiment of text
   */
  analyze(text: string): EmotionResult {
    const tokens = this.tokenize(text.toLowerCase());
    const emojiSentiment = this.analyzeEmojis(text);
    const wordSentiment = this.analyzeWords(tokens);

    // Combine sentiment scores
    const totalSentiment = wordSentiment + emojiSentiment;
    const normalizedSentiment = Math.max(-1, Math.min(1, totalSentiment / 5));

    // Detect emotions
    const emotions = this.detectEmotions(text, tokens);

    // Determine primary emotion
    const primary = this.getPrimaryEmotion(emotions, normalizedSentiment);

    // Calculate intensity
    const intensity = this.calculateIntensity(text, normalizedSentiment);

    return {
      primary,
      emotions,
      sentiment: {
        score: normalizedSentiment,
        confidence: this.calculateConfidence(tokens.length, Math.abs(normalizedSentiment)),
        comparative: totalSentiment / Math.max(1, tokens.length),
      },
      intensity,
    };
  }

  /**
   * Analyze text with full context
   */
  analyzeText(text: string): TextAnalysisResult {
    const emotion = this.analyze(text);
    const keyPhrases = this.extractKeyPhrases(text);
    const entities = this.extractEntities(text);
    const urgency = this.calculateUrgency(text, emotion);

    return {
      text,
      emotion,
      keyPhrases,
      entities,
      urgency,
    };
  }

  /**
   * Get emotional context from history
   */
  getContext(history: EmotionSnapshot[]): EmotionalContext {
    if (history.length === 0) {
      return {
        currentEmotion: EmotionType.NEUTRAL,
        history: [],
        trend: "stable",
        averageSentiment: 0,
        volatility: 0,
      };
    }

    const recent = history.slice(-10);
    const sentiments = recent.map((h) => h.sentiment);
    const averageSentiment = sentiments.reduce((a, b) => a + b, 0) / sentiments.length;

    // Calculate volatility
    const variance =
      sentiments.reduce((sum, s) => sum + Math.pow(s - averageSentiment, 2), 0) / sentiments.length;
    const volatility = Math.min(1, Math.sqrt(variance));

    // Determine trend
    const trend = this.calculateTrend(sentiments);

    // Get current emotion
    const currentEmotion = recent[recent.length - 1].emotion;

    return {
      currentEmotion,
      history: recent,
      trend,
      averageSentiment,
      volatility,
    };
  }

  /**
   * Tokenize text
   */
  private tokenize(text: string): string[] {
    return text
      .replace(/[^\w\s\u{1F300}-\u{1F9FF}]/gu, " ")
      .split(/\s+/)
      .filter((t) => t.length > 0);
  }

  /**
   * Analyze emoji sentiment
   */
  private analyzeEmojis(text: string): number {
    let score = 0;
    for (const [emoji, value] of Object.entries(EMOJI_SENTIMENT)) {
      const count = (text.match(new RegExp(emoji, "g")) || []).length;
      score += count * value;
    }
    return score;
  }

  /**
   * Analyze word sentiment
   */
  private analyzeWords(tokens: string[]): number {
    let score = 0;
    let negate = false;

    for (const token of tokens) {
      if (["not", "no", "never", "neither", "nor", "none"].includes(token)) {
        negate = true;
        continue;
      }

      const sentiment = SENTIMENT_LEXICON[token];
      if (sentiment !== undefined) {
        let value = sentiment;

        // Apply negation
        if (negate && value !== 0) {
          value = -value * 0.5;
          negate = false;
        }

        score += value;
      }
    }

    return score;
  }

  /**
   * Detect emotions from text
   */
  private detectEmotions(text: string, tokens: string[]): Record<EmotionType, number> {
    const emotions: Record<EmotionType, number> = {
      [EmotionType.JOY]: 0,
      [EmotionType.SADNESS]: 0,
      [EmotionType.ANGER]: 0,
      [EmotionType.FEAR]: 0,
      [EmotionType.SURPRISE]: 0,
      [EmotionType.DISGUST]: 0,
      [EmotionType.NEUTRAL]: 0,
      [EmotionType.TRUST]: 0,
      [EmotionType.ANTICIPATION]: 0,
    };

    for (const { emotion, patterns, keywords } of EMOTION_PATTERNS) {
      let score = 0;

      // Check patterns
      for (const pattern of patterns) {
        const matches = text.match(pattern);
        if (matches) {
          score += matches.length * 0.5;
        }
      }

      // Check keywords
      for (const keyword of keywords) {
        if (tokens.includes(keyword)) {
          score += 0.3;
        }
      }

      emotions[emotion] = Math.min(1, score);
    }

    // Set neutral if no strong emotions
    const maxEmotion = Math.max(...Object.values(emotions));
    if (maxEmotion < 0.3) {
      emotions[EmotionType.NEUTRAL] = 1 - maxEmotion;
    }

    return emotions;
  }

  /**
   * Get primary emotion
   */
  private getPrimaryEmotion(emotions: Record<EmotionType, number>, sentiment: number): EmotionType {
    const entries = Object.entries(emotions) as [EmotionType, number][];
    entries.sort((a, b) => b[1] - a[1]);

    // If neutral is highest and sentiment is strong, adjust
    if (entries[0][0] === EmotionType.NEUTRAL && entries[0][1] > 0.5) {
      if (sentiment > 0.3) {
        return EmotionType.JOY;
      } else if (sentiment < -0.3) {
        return EmotionType.SADNESS;
      }
    }

    return entries[0][0];
  }

  /**
   * Calculate intensity
   */
  private calculateIntensity(text: string, sentiment: number): number {
    let intensity = Math.abs(sentiment);

    // Check for intensity markers
    const capsRatio = (text.match(/[A-Z]/g) || []).length / text.length;
    const exclamationCount = (text.match(/!/g) || []).length;
    const questionCount = (text.match(/\?/g) || []).length;

    intensity += capsRatio * 0.3;
    intensity += Math.min(0.3, exclamationCount * 0.1);
    intensity += Math.min(0.2, questionCount * 0.1);

    return Math.min(1, intensity);
  }

  /**
   * Calculate confidence
   */
  private calculateConfidence(tokenCount: number, sentimentStrength: number): number {
    // More tokens and stronger sentiment = higher confidence
    const tokenConfidence = Math.min(1, tokenCount / 10);
    const strengthConfidence = sentimentStrength;
    return (tokenConfidence + strengthConfidence) / 2;
  }

  /**
   * Extract key phrases
   */
  private extractKeyPhrases(text: string): string[] {
    const phrases: string[] = [];
    const words = text.toLowerCase().split(/\s+/);

    // Look for noun phrases (simplified)
    for (let i = 0; i < words.length - 1; i++) {
      const phrase = words.slice(i, i + 2).join(" ");
      if (phrase.length > 5 && !phrases.includes(phrase)) {
        phrases.push(phrase);
      }
    }

    return phrases.slice(0, 5);
  }

  /**
   * Extract entities (simplified)
   */
  private extractEntities(text: string): string[] {
    const entities: string[] = [];

    // Capitalized words might be entities
    const capitalized = text.match(/\b[A-Z][a-z]+\b/g) || [];
    for (const word of capitalized) {
      if (!entities.includes(word) && word.length > 2) {
        entities.push(word);
      }
    }

    return entities.slice(0, 5);
  }

  /**
   * Calculate urgency
   */
  private calculateUrgency(text: string, emotion: EmotionResult): number {
    let urgency = 0;

    // Urgency keywords
    const urgencyWords = [
      "urgent",
      "asap",
      "immediately",
      "quickly",
      "hurry",
      "emergency",
      "critical",
    ];
    const lowerText = text.toLowerCase();

    for (const word of urgencyWords) {
      if (lowerText.includes(word)) {
        urgency += 0.3;
      }
    }

    // Negative emotions with high intensity
    if (emotion.intensity > 0.7 && emotion.sentiment.score < -0.3) {
      urgency += 0.3;
    }

    return Math.min(1, urgency);
  }

  /**
   * Calculate sentiment trend
   */
  private calculateTrend(sentiments: number[]): "improving" | "declining" | "stable" | "volatile" {
    if (sentiments.length < 3) {
      return "stable";
    }

    // Calculate slope
    const n = sentiments.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = sentiments.reduce((a, b) => a + b, 0);
    const sumXY = sentiments.reduce((sum, y, x) => sum + x * y, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

    // Calculate variance
    const mean = sumY / n;
    const variance = sentiments.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / n;

    if (variance > 0.3) {
      return "volatile";
    } else if (slope > 0.1) {
      return "improving";
    } else if (slope < -0.1) {
      return "declining";
    } else {
      return "stable";
    }
  }
}
