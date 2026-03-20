/**
 * TimeMachine Storage Manager
 *
 * Handles content-addressable storage with deduplication,
 * compression, and encryption for snapshots and recycle bin.
 */

import { createHash, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { readFile, writeFile, mkdir, unlink, access, readdir, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGzip, createGunzip } from "node:zlib";

/**
 * Storage entry metadata
 */
interface StorageEntry {
  hash: string;
  size: number;
  compressed: boolean;
  refs: number;
}

/**
 * Storage manager configuration
 */
interface StorageConfig {
  storagePath: string;
  encryptionKey?: Buffer;
  compressionEnabled: boolean;
  compressionLevel: number;
}

/**
 * Content-addressable storage manager
 */
export class ContentStorage {
  private config: StorageConfig;
  private index: Map<string, StorageEntry> = new Map();
  private indexPath: string;

  constructor(config: StorageConfig) {
    this.config = config;
    this.indexPath = join(config.storagePath, "index.json");
  }

  /**
   * Initialize storage
   */
  async initialize(): Promise<void> {
    await mkdir(this.config.storagePath, { recursive: true });
    await mkdir(join(this.config.storagePath, "objects"), { recursive: true });
    await this.loadIndex();
  }

  /**
   * Store content and return hash
   */
  async store(content: Buffer, options: { compress?: boolean } = {}): Promise<string> {
    const hash = this.computeHash(content);

    // Check if already stored
    const existing = this.index.get(hash);
    if (existing) {
      existing.refs++;
      await this.saveIndex();
      return hash;
    }

    // Prepare content (compress and encrypt)
    let processed = content;
    let compressed = false;

    if (options.compress ?? this.config.compressionEnabled) {
      processed = await this.compress(content);
      compressed = true;
    }

    if (this.config.encryptionKey) {
      processed = this.encrypt(processed);
    }

    // Write to storage
    const objectPath = this.getObjectPath(hash);
    await mkdir(dirname(objectPath), { recursive: true });
    await writeFile(objectPath, processed);

    // Update index
    this.index.set(hash, {
      hash,
      size: content.length,
      compressed,
      refs: 1,
    });

    await this.saveIndex();
    return hash;
  }

  /**
   * Retrieve content by hash
   */
  async retrieve(hash: string): Promise<Buffer> {
    const entry = this.index.get(hash);
    if (!entry) {
      throw new Error(`Content not found: ${hash}`);
    }

    const objectPath = this.getObjectPath(hash);
    let content = await readFile(objectPath);

    if (this.config.encryptionKey) {
      content = this.decrypt(content);
    }

    if (entry.compressed) {
      content = await this.decompress(content);
    }

    return content;
  }

  /**
   * Check if content exists
   */
  async exists(hash: string): Promise<boolean> {
    return this.index.has(hash);
  }

  /**
   * Release reference to content
   */
  async release(hash: string): Promise<void> {
    const entry = this.index.get(hash);
    if (!entry) {
      return;
    }

    entry.refs--;

    if (entry.refs <= 0) {
      // Delete content
      const objectPath = this.getObjectPath(hash);
      try {
        await unlink(objectPath);
      } catch {
        // Ignore errors
      }
      this.index.delete(hash);
    }

    await this.saveIndex();
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<{
    totalObjects: number;
    totalSize: number;
    dedupSavings: number;
  }> {
    let totalSize = 0;
    let dedupSavings = 0;

    for (const entry of this.index.values()) {
      totalSize += entry.size;
      if (entry.refs > 1) {
        dedupSavings += entry.size * (entry.refs - 1);
      }
    }

    return {
      totalObjects: this.index.size,
      totalSize,
      dedupSavings,
    };
  }

  /**
   * Store file from path
   */
  async storeFile(
    filePath: string,
    options: { compress?: boolean } = {},
  ): Promise<{ hash: string; size: number }> {
    const content = await readFile(filePath);
    const hash = await this.store(content, options);
    return { hash, size: content.length };
  }

  /**
   * Retrieve file to path
   */
  async retrieveFile(hash: string, targetPath: string): Promise<void> {
    const content = await this.retrieve(hash);
    await mkdir(dirname(targetPath), { recursive: true });
    await writeFile(targetPath, content);
  }

  /**
   * Compute SHA-256 hash of content
   */
  private computeHash(content: Buffer): string {
    return createHash("sha256").update(content).digest("hex");
  }

  /**
   * Compress content using gzip
   */
  private async compress(content: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const gzip = createGzip({ level: this.config.compressionLevel });
      const chunks: Buffer[] = [];

      gzip.on("data", (chunk: Buffer) => chunks.push(chunk));
      gzip.on("end", () => resolve(Buffer.concat(chunks)));
      gzip.on("error", reject);

      gzip.end(content);
    });
  }

  /**
   * Decompress gzip content
   */
  private async decompress(content: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const gunzip = createGunzip();
      const chunks: Buffer[] = [];

      gunzip.on("data", (chunk: Buffer) => chunks.push(chunk));
      gunzip.on("end", () => resolve(Buffer.concat(chunks)));
      gunzip.on("error", reject);

      gunzip.end(content);
    });
  }

  /**
   * Encrypt content
   */
  private encrypt(content: Buffer): Buffer {
    if (!this.config.encryptionKey) {
      return content;
    }

    const iv = randomBytes(16);
    const cipher = createCipheriv("aes-256-gcm", this.config.encryptionKey, iv);

    const encrypted = Buffer.concat([cipher.update(content), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return Buffer.concat([iv, authTag, encrypted]);
  }

  /**
   * Decrypt content
   */
  private decrypt(content: Buffer): Buffer {
    if (!this.config.encryptionKey) {
      return content;
    }

    const iv = content.subarray(0, 16);
    const authTag = content.subarray(16, 32);
    const encrypted = content.subarray(32);

    const decipher = createDecipheriv("aes-256-gcm", this.config.encryptionKey, iv);
    decipher.setAuthTag(authTag);

    return Buffer.concat([decipher.update(encrypted), decipher.final()]);
  }

  /**
   * Get storage path for object
   */
  private getObjectPath(hash: string): string {
    // Use first 2 chars as directory prefix for better filesystem performance
    const prefix = hash.substring(0, 2);
    return join(this.config.storagePath, "objects", prefix, hash);
  }

  /**
   * Load index from disk
   */
  private async loadIndex(): Promise<void> {
    try {
      const data = await readFile(this.indexPath, "utf-8");
      const entries: StorageEntry[] = JSON.parse(data);
      for (const entry of entries) {
        this.index.set(entry.hash, entry);
      }
    } catch {
      // Index doesn't exist yet, start fresh
      this.index.clear();
    }
  }

  /**
   * Save index to disk
   */
  private async saveIndex(): Promise<void> {
    const entries = Array.from(this.index.values());
    await writeFile(this.indexPath, JSON.stringify(entries, null, 2));
  }
}
