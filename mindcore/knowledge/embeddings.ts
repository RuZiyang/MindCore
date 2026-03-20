/**
 * Knowledge Base - Embedding Engine
 *
 * Provides text embedding generation using lightweight local models.
 * Falls back to simple statistical embeddings if no model is available.
 */

/**
 * Embedding generator interface
 */
export interface EmbeddingGenerator {
  /** Generate embedding for text */
  generate(text: string): Promise<number[]>;
  /** Get embedding dimension */
  getDimension(): number;
}

/**
 * Simple statistical embedding using TF-IDF-like approach
 * No external dependencies, works offline
 */
export class StatisticalEmbedding implements EmbeddingGenerator {
  private dimension: number;
  private vocabulary: Map<string, number> = new Map();
  private documentFrequencies: Map<string, number> = new Map();
  private totalDocuments: number = 0;

  constructor(dimension: number = 384) {
    this.dimension = dimension;
  }

  /**
   * Build vocabulary from corpus
   */
  buildVocabulary(documents: string[]): void {
    const termCounts: Map<string, number> = new Map();

    for (const doc of documents) {
      const terms = this.tokenize(doc);
      const uniqueTerms = new Set(terms);

      for (const term of uniqueTerms) {
        termCounts.set(term, (termCounts.get(term) ?? 0) + 1);
      }
    }

    // Select top terms by frequency
    const sortedTerms = Array.from(termCounts.entries())
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, this.dimension)
      .map(([term]) => term);

    this.vocabulary.clear();
    for (let i = 0; i < sortedTerms.length; i++) {
      this.vocabulary.set(sortedTerms[i], i);
    }

    // Calculate IDF
    this.totalDocuments = documents.length;
    for (const [term, count] of termCounts) {
      if (this.vocabulary.has(term)) {
        const idf = Math.log(this.totalDocuments / (count + 1)) + 1;
        this.documentFrequencies.set(term, idf);
      }
    }
  }

  /**
   * Generate embedding for text
   */
  async generate(text: string): Promise<number[]> {
    const embedding = new Array(this.dimension).fill(0);
    const terms = this.tokenize(text);

    // Term frequency
    const termFreq: Map<string, number> = new Map();
    for (const term of terms) {
      termFreq.set(term, (termFreq.get(term) ?? 0) + 1);
    }

    // TF-IDF weighting
    for (const [term, freq] of termFreq) {
      const index = this.vocabulary.get(term);
      if (index !== undefined) {
        const idf = this.documentFrequencies.get(term) ?? 1;
        const tf = Math.log(1 + freq);
        embedding[index] = tf * idf;
      }
    }

    // Normalize
    return this.normalize(embedding);
  }

  /**
   * Get embedding dimension
   */
  getDimension(): number {
    return this.dimension;
  }

  /**
   * Tokenize text into terms
   */
  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2);
  }

  /**
   * Normalize vector to unit length
   */
  private normalize(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (magnitude === 0) {
      return vector;
    }
    return vector.map((val) => val / magnitude);
  }
}

/**
 * Hash-based embedding for quick similarity
 * Deterministic and stateless
 */
export class HashEmbedding implements EmbeddingGenerator {
  private dimension: number;

  constructor(dimension: number = 384) {
    this.dimension = dimension;
  }

  /**
   * Generate embedding using hash-based feature extraction
   */
  async generate(text: string): Promise<number[]> {
    const embedding = new Array(this.dimension).fill(0);
    const ngrams = this.extractNgrams(text.toLowerCase(), 3);

    for (const ngram of ngrams) {
      const hash = this.hashString(ngram);
      const index = Math.abs(hash) % this.dimension;
      embedding[index] += 1;
    }

    return this.normalize(embedding);
  }

  /**
   * Get embedding dimension
   */
  getDimension(): number {
    return this.dimension;
  }

  /**
   * Extract character n-grams
   */
  private extractNgrams(text: string, n: number): string[] {
    const ngrams: string[] = [];
    const cleaned = text.replace(/\s+/g, " ");
    for (let i = 0; i <= cleaned.length - n; i++) {
      ngrams.push(cleaned.slice(i, i + n));
    }
    return ngrams;
  }

  /**
   * Simple hash function
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash + char) | 0;
    }
    return hash;
  }

  /**
   * Normalize vector
   */
  private normalize(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (magnitude === 0) {
      return vector;
    }
    return vector.map((val) => val / magnitude);
  }
}

/**
 * Embedding manager that selects best available method
 */
export class EmbeddingManager implements EmbeddingGenerator {
  private generator: EmbeddingGenerator;
  private dimension: number;

  constructor(dimension: number = 384) {
    this.dimension = dimension;
    // Use hash-based embedding as default (no dependencies, deterministic)
    this.generator = new HashEmbedding(dimension);
  }

  /**
   * Set custom embedding generator
   */
  setGenerator(generator: EmbeddingGenerator): void {
    this.generator = generator;
  }

  /**
   * Generate embedding
   */
  async generate(text: string): Promise<number[]> {
    return this.generator.generate(text);
  }

  /**
   * Get embedding dimension
   */
  getDimension(): number {
    return this.generator.getDimension();
  }

  /**
   * Calculate cosine similarity between two embeddings
   */
  static cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error("Embeddings must have same dimension");
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Calculate Euclidean distance
   */
  static euclideanDistance(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error("Embeddings must have same dimension");
    }

    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const diff = a[i] - b[i];
      sum += diff * diff;
    }

    return Math.sqrt(sum);
  }

  /**
   * Find k nearest neighbors
   */
  static findNearest(
    query: number[],
    candidates: Array<{ id: string; embedding: number[] }>,
    k: number = 5,
  ): Array<{ id: string; score: number }> {
    const scored = candidates.map((c) => ({
      id: c.id,
      score: EmbeddingManager.cosineSimilarity(query, c.embedding),
    }));

    return scored.toSorted((a, b) => b.score - a.score).slice(0, k);
  }
}
