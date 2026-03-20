/**
 * MindCore Spatial Awareness Engine - Environmental Graph
 * Feature 1: Spatial Awareness Topology Engine - Graph Database
 *
 * Lightweight in-memory graph using adjacency maps
 * No external dependencies - pure TypeScript implementation
 */

import type {
  Entity,
  EntityType,
  Relationship,
  RelationshipType,
  GraphQuery,
  GraphResult,
} from "./types.js";

/** Graph node with adjacency information */
interface GraphNode {
  entity: Entity;
  outgoing: Map<string, Relationship>; // targetId -> relationship
  incoming: Map<string, Relationship>; // sourceId -> relationship
}

/** Environmental graph implementation */
export class EnvironmentalGraph {
  private nodes: Map<string, GraphNode> = new Map();

  /**
   * Add or update entity in graph
   */
  addEntity(entity: Entity): void {
    const existing = this.nodes.get(entity.id);
    if (existing) {
      // Update existing entity
      existing.entity = { ...entity, updatedAt: Date.now() };
    } else {
      // Create new node
      this.nodes.set(entity.id, {
        entity,
        outgoing: new Map(),
        incoming: new Map(),
      });
    }
  }

  /**
   * Remove entity from graph
   */
  removeEntity(entityId: string): boolean {
    const node = this.nodes.get(entityId);
    if (!node) {
      return false;
    }

    // Remove all relationships
    for (const [targetId] of Array.from(node.outgoing)) {
      this.removeRelationship(entityId, targetId);
    }
    for (const [sourceId] of Array.from(node.incoming)) {
      this.removeRelationship(sourceId, entityId);
    }

    return this.nodes.delete(entityId);
  }

  /**
   * Get entity by ID
   */
  getEntity(id: string): Entity | undefined {
    return this.nodes.get(id)?.entity;
  }

  /**
   * Add relationship between entities
   */
  addRelationship(rel: Relationship): void {
    const fromNode = this.nodes.get(rel.from);
    const toNode = this.nodes.get(rel.to);

    if (!fromNode || !toNode) {
      throw new Error(`Cannot add relationship: entity not found (${rel.from} -> ${rel.to})`);
    }

    fromNode.outgoing.set(rel.to, rel);
    toNode.incoming.set(rel.from, rel);
  }

  /**
   * Remove relationship
   */
  removeRelationship(fromId: string, toId: string): boolean {
    const fromNode = this.nodes.get(fromId);
    const toNode = this.nodes.get(toId);

    if (!fromNode || !toNode) {
      return false;
    }

    const existed = fromNode.outgoing.has(toId);
    fromNode.outgoing.delete(toId);
    toNode.incoming.delete(fromId);

    return existed;
  }

  /**
   * Get relationship between two entities
   */
  getRelationship(fromId: string, toId: string): Relationship | undefined {
    return this.nodes.get(fromId)?.outgoing.get(toId);
  }

  /**
   * Query graph from a starting entity
   */
  query(fromId: string, options: GraphQuery = {}): GraphResult[] {
    const startNode = this.nodes.get(fromId);
    if (!startNode) {
      return [];
    }

    const results: GraphResult[] = [];
    const visited = new Set<string>();
    const queue: Array<{ id: string; path: string[]; weight: number; rels: Relationship[] }> = [
      { id: fromId, path: [fromId], weight: 1, rels: [] },
    ];

    const maxHops = options.maxHops ?? 3;
    const minWeight = options.minWeight ?? 0;

    while (queue.length > 0) {
      const current = queue.shift()!;

      if (visited.has(current.id)) {
        continue;
      }
      visited.add(current.id);

      const node = this.nodes.get(current.id);
      if (!node) {
        continue;
      }

      // Check if this node matches query
      const matchesType = !options.type || node.entity.type === options.type;
      const matchesWeight = current.weight >= minWeight;

      if (matchesType && matchesWeight && current.id !== fromId) {
        results.push({
          entity: node.entity,
          path: current.path,
          weight: current.weight,
          relationships: current.rels,
        });
      }

      // Explore neighbors
      if (current.path.length < maxHops + 1) {
        for (const [targetId, rel] of Array.from(node.outgoing)) {
          if (!visited.has(targetId)) {
            const matchesRel = !options.relationship || rel.type === options.relationship;
            if (matchesRel) {
              queue.push({
                id: targetId,
                path: [...current.path, targetId],
                weight: current.weight * rel.weight,
                rels: [...current.rels, rel],
              });
            }
          }
        }
      }
    }

    // Sort by weight descending
    results.sort((a, b) => b.weight - a.weight);

    return results;
  }

  /**
   * Find entities by type
   */
  findByType(type: EntityType): Entity[] {
    const results: Entity[] = [];
    for (const node of Array.from(this.nodes.values())) {
      if (node.entity.type === type) {
        results.push(node.entity);
      }
    }
    return results;
  }

  /**
   * Search entities by name (case-insensitive)
   */
  searchByName(query: string, type?: EntityType): Entity[] {
    const lowerQuery = query.toLowerCase();
    const results: Entity[] = [];

    for (const node of Array.from(this.nodes.values())) {
      const matchesType = !type || node.entity.type === type;
      const matchesName = node.entity.name.toLowerCase().includes(lowerQuery);

      if (matchesType && matchesName) {
        results.push(node.entity);
      }
    }

    return results;
  }

  /**
   * Get neighbors of an entity
   */
  getNeighbors(entityId: string, relationshipType?: RelationshipType): Entity[] {
    const node = this.nodes.get(entityId);
    if (!node) {
      return [];
    }

    const results: Entity[] = [];

    for (const [targetId, rel] of Array.from(node.outgoing)) {
      if (!relationshipType || rel.type === relationshipType) {
        const target = this.nodes.get(targetId)?.entity;
        if (target) {
          results.push(target);
        }
      }
    }

    return results;
  }

  /**
   * Get all entities
   */
  getAllEntities(): Entity[] {
    return Array.from(this.nodes.values()).map((n) => n.entity);
  }

  /**
   * Get entity count
   */
  getEntityCount(): number {
    return this.nodes.size;
  }

  /**
   * Get relationship count
   */
  getRelationshipCount(): number {
    let count = 0;
    for (const node of Array.from(this.nodes.values())) {
      count += node.outgoing.size;
    }
    return count;
  }

  /**
   * Clear all data
   */
  clear(): void {
    this.nodes.clear();
  }

  /**
   * Export graph to JSON
   */
  toJSON(): { entities: Entity[]; relationships: Relationship[] } {
    const entities: Entity[] = [];
    const relationships: Relationship[] = [];
    const seenRels = new Set<string>();

    for (const node of Array.from(this.nodes.values())) {
      entities.push(node.entity);

      for (const [targetId, rel] of Array.from(node.outgoing)) {
        const relKey = `${rel.from}->${targetId}`;
        if (!seenRels.has(relKey)) {
          seenRels.add(relKey);
          relationships.push(rel);
        }
      }
    }

    return { entities, relationships };
  }

  /**
   * Import graph from JSON
   */
  fromJSON(data: { entities: Entity[]; relationships: Relationship[] }): void {
    this.clear();

    for (const entity of data.entities) {
      this.addEntity(entity);
    }

    for (const rel of data.relationships) {
      this.addRelationship(rel);
    }
  }
}

/** Global graph instance */
let globalGraph: EnvironmentalGraph | null = null;

/**
 * Get or create global graph instance
 */
export function getGlobalGraph(): EnvironmentalGraph {
  if (!globalGraph) {
    globalGraph = new EnvironmentalGraph();
  }
  return globalGraph;
}

/**
 * Reset global graph (mainly for testing)
 */
export function resetGlobalGraph(): void {
  globalGraph = null;
}
