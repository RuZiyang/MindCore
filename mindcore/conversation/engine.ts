/**
 * Conversation Branching Engine
 *
 * Core implementation for thread management, branching, and timeline navigation.
 */

import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import {
  ConversationNode,
  ConversationBranch,
  ConversationTree,
  TimelinePosition,
  NavigationDirection,
  ConversationConfig,
  ConversationExport,
  SerializedTree,
  ConversationSearchResult,
  BranchDiff,
  ConversationEventType,
  ConversationEvent,
  NodeMetadata,
} from "./types.js";

/**
 * Default configuration
 */
const DEFAULT_CONFIG: Partial<ConversationConfig> = {
  maxBranches: 100,
  maxNodes: 10000,
  autoSaveInterval: 30000,
  enableBranching: true,
};

/**
 * Conversation engine
 */
export class ConversationEngine extends EventEmitter {
  private config: ConversationConfig;
  private tree: ConversationTree;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(config: Partial<ConversationConfig>) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config } as ConversationConfig;

    // Initialize empty tree
    const rootNodeId = randomUUID();
    const mainBranchId = randomUUID();
    const now = Date.now();

    const rootNode: ConversationNode = {
      id: rootNodeId,
      parentId: null,
      childrenIds: [],
      content: "",
      role: "system",
      timestamp: now,
      metadata: { tags: [], properties: {} },
    };

    const mainBranch: ConversationBranch = {
      id: mainBranchId,
      name: "main",
      rootNodeId,
      activeNodeId: rootNodeId,
      createdAt: now,
      lastActiveAt: now,
      isMain: true,
    };

    this.tree = {
      id: randomUUID(),
      title: "New Conversation",
      nodes: new Map([[rootNodeId, rootNode]]),
      branches: new Map([[mainBranchId, mainBranch]]),
      mainBranchId,
      activeBranchId: mainBranchId,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Initialize conversation engine
   */
  async initialize(): Promise<void> {
    await mkdir(this.config.storagePath, { recursive: true });
    await this.load();
    this.startAutoSave();
    this.emit("ready");
  }

  /**
   * Add a message to the conversation
   */
  addMessage(
    content: string,
    role: "user" | "assistant" | "system",
    metadata: Partial<NodeMetadata> = {},
  ): ConversationNode {
    const branch = this.tree.branches.get(this.tree.activeBranchId);
    if (!branch) {
      throw new Error("Active branch not found");
    }

    const nodeId = randomUUID();
    const now = Date.now();

    const node: ConversationNode = {
      id: nodeId,
      parentId: branch.activeNodeId,
      childrenIds: [],
      content,
      role,
      timestamp: now,
      metadata: {
        tags: metadata.tags ?? [],
        properties: metadata.properties ?? {},
        ...metadata,
      },
    };

    // Add to parent
    const parent = this.tree.nodes.get(branch.activeNodeId);
    if (parent) {
      parent.childrenIds.push(nodeId);
    }

    // Add to tree
    this.tree.nodes.set(nodeId, node);
    branch.activeNodeId = nodeId;
    branch.lastActiveAt = now;
    this.tree.updatedAt = now;

    this.emitEvent(ConversationEventType.NODE_ADDED, { node, branchId: branch.id });

    return node;
  }

  /**
   * Create a new branch from current position
   */
  createBranch(name: string): ConversationBranch | null {
    if (!this.config.enableBranching) {
      return null;
    }

    if (this.tree.branches.size >= this.config.maxBranches) {
      throw new Error("Maximum number of branches reached");
    }

    const currentBranch = this.tree.branches.get(this.tree.activeBranchId);
    if (!currentBranch) {
      return null;
    }

    const branchId = randomUUID();
    const now = Date.now();

    const branch: ConversationBranch = {
      id: branchId,
      name,
      rootNodeId: currentBranch.activeNodeId,
      activeNodeId: currentBranch.activeNodeId,
      createdAt: now,
      lastActiveAt: now,
      isMain: false,
    };

    this.tree.branches.set(branchId, branch);
    this.tree.activeBranchId = branchId;
    this.tree.updatedAt = now;

    this.emitEvent(ConversationEventType.BRANCH_CREATED, { branch });

    return branch;
  }

  /**
   * Switch to a different branch
   */
  switchBranch(branchId: string): boolean {
    const branch = this.tree.branches.get(branchId);
    if (!branch) {
      return false;
    }

    this.tree.activeBranchId = branchId;
    branch.lastActiveAt = Date.now();
    this.tree.updatedAt = Date.now();

    this.emitEvent(ConversationEventType.BRANCH_SWITCHED, { branchId });

    return true;
  }

  /**
   * Navigate within the conversation
   */
  navigate(direction: NavigationDirection): TimelinePosition | null {
    const branch = this.tree.branches.get(this.tree.activeBranchId);
    if (!branch) {
      return null;
    }

    const currentNode = this.tree.nodes.get(branch.activeNodeId);
    if (!currentNode) {
      return null;
    }

    let targetNodeId: string | null = null;

    switch (direction) {
      case NavigationDirection.UP:
        if (currentNode.parentId) {
          targetNodeId = currentNode.parentId;
        }
        break;
      case NavigationDirection.DOWN:
        if (currentNode.childrenIds.length > 0) {
          targetNodeId = currentNode.childrenIds[0];
        }
        break;
      case NavigationDirection.LEFT:
        // Go to previous sibling
        if (currentNode.parentId) {
          const parent = this.tree.nodes.get(currentNode.parentId);
          if (parent) {
            const index = parent.childrenIds.indexOf(currentNode.id);
            if (index > 0) {
              targetNodeId = parent.childrenIds[index - 1];
            }
          }
        }
        break;
      case NavigationDirection.RIGHT:
        // Go to next sibling
        if (currentNode.parentId) {
          const parent = this.tree.nodes.get(currentNode.parentId);
          if (parent) {
            const index = parent.childrenIds.indexOf(currentNode.id);
            if (index < parent.childrenIds.length - 1) {
              targetNodeId = parent.childrenIds[index + 1];
            }
          }
        }
        break;
      case NavigationDirection.HOME:
        targetNodeId = branch.rootNodeId;
        break;
      case NavigationDirection.END:
        // Find leaf node
        targetNodeId = this.findLeafNode(branch.activeNodeId);
        break;
    }

    if (targetNodeId) {
      branch.activeNodeId = targetNodeId;
      return this.getCurrentPosition();
    }

    return null;
  }

  /**
   * Jump to a specific node
   */
  jumpToNode(nodeId: string): boolean {
    const node = this.tree.nodes.get(nodeId);
    if (!node) {
      return false;
    }

    // Find which branch this node belongs to
    for (const branch of this.tree.branches.values()) {
      if (this.isNodeInBranch(nodeId, branch.id)) {
        this.tree.activeBranchId = branch.id;
        branch.activeNodeId = nodeId;
        branch.lastActiveAt = Date.now();
        this.tree.updatedAt = Date.now();
        return true;
      }
    }

    return false;
  }

  /**
   * Get current position
   */
  getCurrentPosition(): TimelinePosition {
    const branch = this.tree.branches.get(this.tree.activeBranchId);
    if (!branch) {
      throw new Error("Active branch not found");
    }

    const path = this.getPathToRoot(branch.activeNodeId);

    return {
      branchId: branch.id,
      nodeId: branch.activeNodeId,
      index: path.length - 1,
      total: this.getBranchNodeCount(branch.id),
    };
  }

  /**
   * Get current branch messages
   */
  getMessages(): ConversationNode[] {
    const branch = this.tree.branches.get(this.tree.activeBranchId);
    if (!branch) {
      return [];
    }

    const messages: ConversationNode[] = [];
    const visited = new Set<string>();

    // Collect from root to active node
    const collectPath = (nodeId: string) => {
      if (visited.has(nodeId)) {
        return;
      }
      visited.add(nodeId);

      const node = this.tree.nodes.get(nodeId);
      if (!node) {
        return;
      }

      if (node.parentId) {
        collectPath(node.parentId);
      }

      messages.push(node);
    };

    collectPath(branch.activeNodeId);

    return messages;
  }

  /**
   * Get all branches
   */
  getBranches(): ConversationBranch[] {
    return Array.from(this.tree.branches.values()).toSorted(
      (a, b) => b.lastActiveAt - a.lastActiveAt,
    );
  }

  /**
   * Get branch by ID
   */
  getBranch(branchId: string): ConversationBranch | null {
    return this.tree.branches.get(branchId) ?? null;
  }

  /**
   * Rename a branch
   */
  renameBranch(branchId: string, newName: string): boolean {
    const branch = this.tree.branches.get(branchId);
    if (!branch) {
      return false;
    }

    branch.name = newName;
    this.tree.updatedAt = Date.now();
    return true;
  }

  /**
   * Delete a branch
   */
  deleteBranch(branchId: string): boolean {
    if (branchId === this.tree.mainBranchId) {
      throw new Error("Cannot delete main branch");
    }

    const deleted = this.tree.branches.delete(branchId);
    if (deleted && this.tree.activeBranchId === branchId) {
      this.tree.activeBranchId = this.tree.mainBranchId;
    }

    this.tree.updatedAt = Date.now();
    return deleted;
  }

  /**
   * Search in conversation
   */
  search(query: string): ConversationSearchResult[] {
    const results: ConversationSearchResult[] = [];
    const lowerQuery = query.toLowerCase();

    for (const [nodeId, node] of this.tree.nodes) {
      if (node.content.toLowerCase().includes(lowerQuery)) {
        // Find which branch this node belongs to
        for (const branch of this.tree.branches.values()) {
          if (this.isNodeInBranch(nodeId, branch.id)) {
            results.push({
              nodeId,
              branchId: branch.id,
              excerpt: this.generateExcerpt(node.content, query),
              score: this.calculateRelevance(node.content, query),
            });
            break;
          }
        }
      }
    }

    return results.toSorted((a, b) => b.score - a.score);
  }

  /**
   * Compare two branches
   */
  compareBranches(branchIdA: string, branchIdB: string): BranchDiff | null {
    const branchA = this.tree.branches.get(branchIdA);
    const branchB = this.tree.branches.get(branchIdB);

    if (!branchA || !branchB) {
      return null;
    }

    // Find common ancestor
    const ancestorsA = this.getPathToRoot(branchA.rootNodeId);
    const ancestorsB = this.getPathToRoot(branchB.rootNodeId);
    let commonAncestorId: string | null = null;

    for (const id of ancestorsA) {
      if (ancestorsB.includes(id)) {
        commonAncestorId = id;
        break;
      }
    }

    if (!commonAncestorId) {
      return null;
    }

    const nodesA = this.getBranchNodes(branchIdA);
    const nodesB = this.getBranchNodes(branchIdB);

    const onlyInA = nodesA.filter((id) => !nodesB.includes(id));
    const onlyInB = nodesB.filter((id) => !nodesA.includes(id));

    return {
      commonAncestorId,
      onlyInA,
      onlyInB,
      different: [],
    };
  }

  /**
   * Export conversation
   */
  async export(): Promise<ConversationExport> {
    return {
      version: "1.0",
      exportedAt: Date.now(),
      tree: this.serializeTree(),
    };
  }

  /**
   * Import conversation
   */
  async import(data: ConversationExport): Promise<void> {
    if (data.version !== "1.0") {
      throw new Error(`Unsupported version: ${data.version}`);
    }

    this.deserializeTree(data.tree);
    await this.save();

    this.emitEvent(ConversationEventType.TREE_LOADED, { treeId: this.tree.id });
  }

  /**
   * Save conversation to disk
   */
  async save(): Promise<void> {
    const dataPath = join(this.config.storagePath, `${this.tree.id}.json`);
    const data = {
      tree: this.serializeTree(),
      savedAt: Date.now(),
    };

    await writeFile(dataPath, JSON.stringify(data, null, 2));

    this.emitEvent(ConversationEventType.TREE_SAVED, { treeId: this.tree.id });
  }

  /**
   * Load conversation from disk
   */
  async load(): Promise<void> {
    try {
      const dataPath = join(this.config.storagePath, `${this.tree.id}.json`);
      const data = JSON.parse(await readFile(dataPath, "utf-8"));

      if (data.tree) {
        this.deserializeTree(data.tree);
      }
    } catch {
      // No saved data yet
    }
  }

  /**
   * Get tree statistics
   */
  getStats(): {
    totalNodes: number;
    totalBranches: number;
    activeBranch: string;
    depth: number;
  } {
    const branch = this.tree.branches.get(this.tree.activeBranchId);
    const depth = branch ? this.getPathToRoot(branch.activeNodeId).length : 0;

    return {
      totalNodes: this.tree.nodes.size,
      totalBranches: this.tree.branches.size,
      activeBranch: this.tree.branches.get(this.tree.activeBranchId)?.name ?? "unknown",
      depth,
    };
  }

  /**
   * Dispose and cleanup
   */
  async dispose(): Promise<void> {
    this.stopAutoSave();
    await this.save();
    this.removeAllListeners();
  }

  /**
   * Serialize tree
   */
  private serializeTree(): SerializedTree {
    return {
      id: this.tree.id,
      title: this.tree.title,
      nodes: Array.from(this.tree.nodes.values()).map((node) => ({
        id: node.id,
        parentId: node.parentId,
        childrenIds: node.childrenIds,
        content: node.content,
        role: node.role,
        timestamp: node.timestamp,
        metadata: node.metadata,
        branchName: node.branchName,
      })),
      branches: Array.from(this.tree.branches.values()).map((branch) => ({
        id: branch.id,
        name: branch.name,
        rootNodeId: branch.rootNodeId,
        activeNodeId: branch.activeNodeId,
        createdAt: branch.createdAt,
        lastActiveAt: branch.lastActiveAt,
        isMain: branch.isMain,
      })),
      mainBranchId: this.tree.mainBranchId,
      activeBranchId: this.tree.activeBranchId,
      createdAt: this.tree.createdAt,
      updatedAt: this.tree.updatedAt,
    };
  }

  /**
   * Deserialize tree
   */
  private deserializeTree(serialized: SerializedTree): void {
    this.tree.id = serialized.id;
    this.tree.title = serialized.title;
    this.tree.mainBranchId = serialized.mainBranchId;
    this.tree.activeBranchId = serialized.activeBranchId;
    this.tree.createdAt = serialized.createdAt;
    this.tree.updatedAt = serialized.updatedAt;

    // Deserialize nodes
    this.tree.nodes.clear();
    for (const node of serialized.nodes) {
      this.tree.nodes.set(node.id, {
        id: node.id,
        parentId: node.parentId,
        childrenIds: node.childrenIds,
        content: node.content,
        role: node.role,
        timestamp: node.timestamp,
        metadata: node.metadata,
        branchName: node.branchName,
      });
    }

    // Deserialize branches
    this.tree.branches.clear();
    for (const branch of serialized.branches) {
      this.tree.branches.set(branch.id, {
        id: branch.id,
        name: branch.name,
        rootNodeId: branch.rootNodeId,
        activeNodeId: branch.activeNodeId,
        createdAt: branch.createdAt,
        lastActiveAt: branch.lastActiveAt,
        isMain: branch.isMain,
      });
    }
  }

  /**
   * Get path from node to root
   */
  private getPathToRoot(nodeId: string): string[] {
    const path: string[] = [];
    let currentId: string | null = nodeId;

    while (currentId) {
      path.unshift(currentId);
      const node = this.tree.nodes.get(currentId);
      currentId = node?.parentId ?? null;
    }

    return path;
  }

  /**
   * Check if node is in branch
   */
  private isNodeInBranch(nodeId: string, branchId: string): boolean {
    const branch = this.tree.branches.get(branchId);
    if (!branch) {
      return false;
    }

    const branchPath = this.getPathToRoot(branch.activeNodeId);
    const nodePath = this.getPathToRoot(nodeId);

    // Node is in branch if its path includes the branch root
    return nodePath.includes(branch.rootNodeId);
  }

  /**
   * Get all nodes in a branch
   */
  private getBranchNodes(branchId: string): string[] {
    const branch = this.tree.branches.get(branchId);
    if (!branch) {
      return [];
    }

    const nodes: string[] = [];
    const visited = new Set<string>();

    const traverse = (nodeId: string) => {
      if (visited.has(nodeId)) {
        return;
      }
      visited.add(nodeId);
      nodes.push(nodeId);

      const node = this.tree.nodes.get(nodeId);
      if (node) {
        for (const childId of node.childrenIds) {
          traverse(childId);
        }
      }
    };

    traverse(branch.rootNodeId);
    return nodes;
  }

  /**
   * Get branch node count
   */
  private getBranchNodeCount(branchId: string): number {
    return this.getBranchNodes(branchId).length;
  }

  /**
   * Find leaf node from starting node
   */
  private findLeafNode(startNodeId: string): string {
    let currentId = startNodeId;

    while (true) {
      const node = this.tree.nodes.get(currentId);
      if (!node || node.childrenIds.length === 0) {
        break;
      }
      currentId = node.childrenIds[0];
    }

    return currentId;
  }

  /**
   * Generate excerpt with highlighted query
   */
  private generateExcerpt(content: string, query: string): string {
    const maxLength = 100;
    const lowerContent = content.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const index = lowerContent.indexOf(lowerQuery);

    if (index === -1) {
      return content.slice(0, maxLength) + (content.length > maxLength ? "..." : "");
    }

    const start = Math.max(0, index - 30);
    const end = Math.min(content.length, index + query.length + 30);

    let excerpt = content.slice(start, end);
    if (start > 0) {
      excerpt = "..." + excerpt;
    }
    if (end < content.length) {
      excerpt = excerpt + "...";
    }

    return excerpt;
  }

  /**
   * Calculate relevance score
   */
  private calculateRelevance(content: string, query: string): number {
    const lowerContent = content.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const count = (lowerContent.match(new RegExp(lowerQuery, "g")) || []).length;
    return count / (content.length / 100 + 1);
  }

  /**
   * Start auto-save
   */
  private startAutoSave(): void {
    if (this.saveTimer) {
      return;
    }

    this.saveTimer = setInterval(async () => {
      await this.save();
    }, this.config.autoSaveInterval);
  }

  /**
   * Stop auto-save
   */
  private stopAutoSave(): void {
    if (this.saveTimer) {
      clearInterval(this.saveTimer);
      this.saveTimer = null;
    }
  }

  /**
   * Emit conversation event
   */
  private emitEvent(type: ConversationEventType, data: Record<string, unknown>): void {
    const event: ConversationEvent = {
      type,
      timestamp: Date.now(),
      data,
    };
    this.emit("conversation", event);
  }
}
