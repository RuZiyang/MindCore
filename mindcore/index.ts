/**
 * MindCore - Personal AI Cognitive Core
 *
 * MindCore is a deeply customized AI assistant based on OpenClaw,
 * focusing on personal user scenarios with 8 core features:
 *
 * 1. Spatial Awareness Topology Engine (Environmental Brain)
 * 2. Behavior Learning Engine (Second Brain)
 * 3. Personal Data Bank (Data Sovereignty) - FOUNDATION
 * 4. Time Machine + Cloud Recycle Bin (Safety Barrier)
 * 5. Cross-Platform Unified Mind (Ecosystem Barrier)
 * 6. Emotional Computing & Companionship (Emotional Barrier)
 * 7. Conversation Branching (Cognitive Thread Management)
 * 8. User Knowledge Base (Long-term Memory)
 *
 * Core Value: Transform AI from a temporary chat tool into a persistent,
 * personalized digital companion with memory and personality.
 *
 * @example
 * ```typescript
 * import { MindCore } from './mindcore/index.js';
 *
 * const core = await MindCore.initialize({
 *   password: 'secure-password'
 * });
 *
 * await core.start();
 *
 * // Get AI context for current situation
 * const context = await core.getContext();
 *
 * // Query knowledge base
 * const knowledge = await core.knowledge.query('project deadlines');
 * ```
 */

import type { BehaviorEngine, BehaviorEngineConfig } from "./behavior/index.js";
import type { ConversationEngine, ConversationConfig } from "./conversation/index.js";
import type { DataBank, DataBankOptions } from "./databank/index.js";
import type { SentimentAnalyzer } from "./emotion/index.js";
import type { KnowledgeEngine, KnowledgeConfig } from "./knowledge/index.js";
import type { SpatialEngine, SpatialConfig } from "./spatial/index.js";
import type { SyncEngine, SyncConfig } from "./sync/index.js";
import type { TimeMachineEngine } from "./timemachine/index.js";
import type { ContentStorage } from "./timemachine/index.js";

/** MindCore configuration */
export interface MindCoreConfig {
  /** DataBank configuration */
  dataBank: DataBankOptions;
  /** Spatial engine configuration */
  spatial?: Partial<SpatialConfig>;
  /** Behavior engine configuration */
  behavior?: Partial<BehaviorEngineConfig>;
  /** TimeMachine configuration */
  timemachine?: {
    storagePath: string;
    autoSnapshot?: boolean;
    snapshotIntervalMinutes?: number;
    maxSnapshots?: number;
  };
  /** Sync configuration */
  sync?: Partial<SyncConfig>;
  /** Knowledge base configuration */
  knowledge?: Partial<KnowledgeConfig>;
  /** Conversation configuration */
  conversation?: Partial<ConversationConfig>;
}

/** MindCore main class */
export class MindCore {
  /** DataBank instance */
  dataBank: DataBank;
  /** Spatial engine instance */
  spatial: SpatialEngine;
  /** Behavior learning engine */
  behavior: BehaviorEngine;
  /** TimeMachine engine */
  timemachine: TimeMachineEngine;
  /** Sync engine */
  sync: SyncEngine;
  /** Knowledge base engine */
  knowledge: KnowledgeEngine;
  /** Emotional analyzer */
  emotion: SentimentAnalyzer;
  /** Conversation engine */
  conversation: ConversationEngine;

  private constructor(
    dataBank: DataBank,
    spatial: SpatialEngine,
    behavior: BehaviorEngine,
    timemachine: TimeMachineEngine,
    sync: SyncEngine,
    knowledge: KnowledgeEngine,
    emotion: SentimentAnalyzer,
    conversation: ConversationEngine,
  ) {
    this.dataBank = dataBank;
    this.spatial = spatial;
    this.behavior = behavior;
    this.timemachine = timemachine;
    this.sync = sync;
    this.knowledge = knowledge;
    this.emotion = emotion;
    this.conversation = conversation;
  }

  /**
   * Initialize MindCore
   */
  static async initialize(config: MindCoreConfig): Promise<MindCore> {
    // Import dynamically to avoid circular dependencies
    const { DataBank } = await import("./databank/index.js");
    const { SpatialEngine, getGlobalEventBus, getGlobalGraph } = await import("./spatial/index.js");
    const { BehaviorEngine } = await import("./behavior/index.js");
    const { TimeMachineEngine, ContentStorage } = await import("./timemachine/index.js");
    const { SyncEngine } = await import("./sync/index.js");
    const { KnowledgeEngine } = await import("./knowledge/index.js");
    const { SentimentAnalyzer } = await import("./emotion/index.js");
    const { ConversationEngine } = await import("./conversation/index.js");

    // Initialize DataBank (foundation layer)
    const dataBank = await DataBank.open(config.dataBank);

    // Initialize Spatial Engine (requires DataBank)
    const events = getGlobalEventBus();
    const graph = getGlobalGraph();
    const spatial = new SpatialEngine(dataBank, events, graph, config.spatial);

    // Initialize Behavior Engine
    const behavior = new BehaviorEngine(config.behavior);

    // Initialize TimeMachine
    const tmStorage = new ContentStorage({
      storagePath: config.timemachine?.storagePath ?? "./timemachine",
      compressionEnabled: true,
      compressionLevel: 6,
    });
    const timemachine = new TimeMachineEngine(
      {
        storagePath: config.timemachine?.storagePath ?? "./timemachine",
        autoSnapshot: config.timemachine?.autoSnapshot ?? false,
        snapshotIntervalMinutes: config.timemachine?.snapshotIntervalMinutes ?? 60,
        maxSnapshots: config.timemachine?.maxSnapshots ?? 50,
        includePaths: [],
        excludePaths: ["node_modules", ".git"],
      },
      tmStorage,
    );

    // Initialize Sync Engine
    const sync = new SyncEngine(
      config.sync ?? { peerId: "mindcore-peer", peerName: "MindCore", deviceType: "desktop" },
    );
    await sync.initialize();

    // Initialize Knowledge Engine
    const knowledge = new KnowledgeEngine(config.knowledge ?? { storagePath: "./knowledge" });
    await knowledge.initialize();

    // Initialize Emotion Analyzer
    const emotion = new SentimentAnalyzer();

    // Initialize Conversation Engine
    const conversation = new ConversationEngine(
      config.conversation ?? { storagePath: "./conversations" },
    );
    await conversation.initialize();

    return new MindCore(
      dataBank,
      spatial,
      behavior,
      timemachine,
      sync,
      knowledge,
      emotion,
      conversation,
    );
  }

  /**
   * Start all MindCore services
   */
  async start(): Promise<void> {
    await this.spatial.start();
    await this.timemachine.initialize();
  }

  /**
   * Stop all MindCore services
   */
  async stop(): Promise<void> {
    await this.spatial.stop();
    await this.timemachine.dispose();
    await this.sync.dispose();
    await this.knowledge.dispose();
    await this.conversation.dispose();
  }

  /**
   * Get comprehensive context for AI
   */
  async getContext(): Promise<{
    spatial: import("./spatial/types.js").SpatialContext;
    behavior: {
      predictions: import("./behavior/types.js").BehaviorPrediction[];
      patterns: import("./behavior/types.js").BehaviorPattern[];
    };
    emotion: import("./emotion/types.js").EmotionResult;
    timestamp: number;
  }> {
    const spatialContext = await this.spatial.getCurrentContext();
    const predictions = await this.behavior.predictNextActions();
    const patterns = this.behavior.getPatterns();
    const emotionResult = this.emotion.analyze("Current context");

    return {
      spatial: spatialContext,
      behavior: {
        predictions,
        patterns,
      },
      emotion: emotionResult,
      timestamp: Date.now(),
    };
  }

  /**
   * Process a user message through the complete MindCore pipeline
   */
  async processMessage(message: string): Promise<{
    emotion: import("./emotion/types.js").EmotionResult;
    knowledge: import("./knowledge/types.js").SearchResult[];
    response: string;
  }> {
    // Analyze emotion
    const emotionResult = this.emotion.analyze(message);

    // Search knowledge base
    const knowledgeResults = await this.knowledge.search({ query: message, limit: 5 });

    // Add to conversation
    this.conversation.addMessage(message, "user");

    // Record behavior event
    await this.behavior.recordEvent({
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      action: "message_sent",
      target: "conversation",
      context: {
        emotion: emotionResult.primary,
        sentiment: emotionResult.sentiment.score,
      },
    });

    return {
      emotion: emotionResult,
      knowledge: knowledgeResults,
      response: "Message processed",
    };
  }

  /**
   * Close MindCore and cleanup
   */
  async close(): Promise<void> {
    await this.stop();
    await this.dataBank.close();
  }
}

// Export submodules
export * from "./databank/index.js";
export * from "./spatial/index.js";
export * from "./behavior/index.js";
export * from "./timemachine/index.js";
export * from "./sync/index.js";
export * from "./knowledge/index.js";
export * from "./emotion/index.js";
export * from "./conversation/index.js";

// Version
export const MINDCORE_VERSION = "1.0.0";
