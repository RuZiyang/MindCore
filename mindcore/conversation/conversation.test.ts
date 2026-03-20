/**
 * Conversation Branching Tests
 *
 * Tests conversation tree, branching, and navigation.
 */

import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { ConversationEngine } from "./engine.js";
import { NavigationDirection } from "./types.js";

describe("ConversationEngine", () => {
  let tempDir: string;
  let engine: ConversationEngine;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "conversation-test-"));
    engine = new ConversationEngine({
      storagePath: tempDir,
      maxBranches: 10,
      maxNodes: 100,
      autoSaveInterval: 60000,
      enableBranching: true,
    });
    await engine.initialize();
  });

  afterEach(async () => {
    await engine.dispose();
  });

  describe("initialization", () => {
    it("should initialize with a main branch", () => {
      const branches = engine.getBranches();
      expect(branches.length).toBe(1);
      expect(branches[0].isMain).toBe(true);
      expect(branches[0].name).toBe("main");
    });

    it("should start with empty messages", () => {
      const messages = engine.getMessages();
      expect(messages.length).toBe(1); // Root node
    });
  });

  describe("addMessage", () => {
    it("should add user message", () => {
      const node = engine.addMessage("Hello", "user");

      expect(node.content).toBe("Hello");
      expect(node.role).toBe("user");
      expect(node.id).toBeDefined();
    });

    it("should add assistant message", () => {
      const node = engine.addMessage("Hi there!", "assistant", {
        model: "gpt-4",
        tokens: 10,
      });

      expect(node.content).toBe("Hi there!");
      expect(node.role).toBe("assistant");
      expect(node.metadata.model).toBe("gpt-4");
      expect(node.metadata.tokens).toBe(10);
    });

    it("should chain messages", () => {
      const userMsg = engine.addMessage("Hello", "user");
      const assistantMsg = engine.addMessage("Hi!", "assistant");

      expect(assistantMsg.parentId).toBe(userMsg.id);
    });

    it("should update branch active node", () => {
      const node = engine.addMessage("Test", "user");
      const position = engine.getCurrentPosition();

      expect(position.nodeId).toBe(node.id);
    });
  });

  describe("branching", () => {
    it("should create a new branch", () => {
      engine.addMessage("Message 1", "user");
      const branch = engine.createBranch("alternative");

      expect(branch).not.toBeNull();
      expect(branch!.name).toBe("alternative");
      expect(branch!.isMain).toBe(false);
    });

    it("should switch to a branch", () => {
      engine.addMessage("Message 1", "user");
      const branch = engine.createBranch("alt")!;

      const switched = engine.switchBranch(branch.id);
      expect(switched).toBe(true);

      const currentBranch = engine
        .getBranches()
        .find((b) => b.id === engine.getCurrentPosition().branchId);
      expect(currentBranch!.name).toBe("alt");
    });

    it("should not allow deleting main branch", () => {
      const mainBranch = engine.getBranches()[0];

      expect(() => engine.deleteBranch(mainBranch.id)).toThrow();
    });

    it("should delete non-main branch", () => {
      engine.addMessage("Message", "user");
      const branch = engine.createBranch("temp")!;

      const deleted = engine.deleteBranch(branch.id);
      expect(deleted).toBe(true);
      expect(engine.getBranch(branch.id)).toBeNull();
    });

    it("should rename a branch", () => {
      const branch = engine.createBranch("old-name")!;
      const renamed = engine.renameBranch(branch.id, "new-name");

      expect(renamed).toBe(true);
      expect(engine.getBranch(branch.id)!.name).toBe("new-name");
    });
  });

  describe("navigation", () => {
    beforeEach(() => {
      engine.addMessage("First", "user");
      engine.addMessage("Second", "assistant");
      engine.addMessage("Third", "user");
    });

    it("should navigate up", () => {
      const initial = engine.getCurrentPosition();
      const position = engine.navigate(NavigationDirection.UP);

      expect(position).not.toBeNull();
      expect(position!.index).toBe(initial.index - 1);
    });

    it("should navigate down", () => {
      engine.navigate(NavigationDirection.UP);
      const position = engine.navigate(NavigationDirection.DOWN);

      expect(position).not.toBeNull();
    });

    it("should navigate to home", () => {
      const position = engine.navigate(NavigationDirection.HOME);

      expect(position).not.toBeNull();
      expect(position!.index).toBe(0);
    });

    it("should navigate to end", () => {
      engine.navigate(NavigationDirection.HOME);
      const position = engine.navigate(NavigationDirection.END);

      expect(position).not.toBeNull();
    });

    it("should jump to specific node", () => {
      const messages = engine.getMessages();
      const targetNode = messages[1];

      const jumped = engine.jumpToNode(targetNode.id);
      expect(jumped).toBe(true);

      const position = engine.getCurrentPosition();
      expect(position.nodeId).toBe(targetNode.id);
    });
  });

  describe("getMessages", () => {
    it("should return messages in order", () => {
      engine.addMessage("User 1", "user");
      engine.addMessage("Assistant 1", "assistant");
      engine.addMessage("User 2", "user");

      const messages = engine.getMessages();

      expect(messages.length).toBe(4); // Including root
      expect(messages[1].content).toBe("User 1");
      expect(messages[2].content).toBe("Assistant 1");
      expect(messages[3].content).toBe("User 2");
    });

    it("should return only messages up to current node", () => {
      engine.addMessage("User 1", "user");
      engine.addMessage("Assistant 1", "assistant");

      // Navigate to first user message
      const messages = engine.getMessages();
      engine.jumpToNode(messages[1].id);

      const currentMessages = engine.getMessages();
      expect(currentMessages.length).toBe(2);
    });
  });

  describe("search", () => {
    beforeEach(() => {
      engine.addMessage("Hello world", "user");
      engine.addMessage("How are you today?", "assistant");
      engine.addMessage("Goodbye world", "user");
    });

    it("should search for text", () => {
      const results = engine.search("world");

      expect(results.length).toBe(2);
      expect(results[0].excerpt.toLowerCase()).toContain("world");
    });

    it("should rank results by relevance", () => {
      const results = engine.search("world");

      // Results should have scores
      expect(results[0].score).toBeGreaterThan(0);
    });

    it("should return empty for no matches", () => {
      const results = engine.search("xyz123");

      expect(results.length).toBe(0);
    });
  });

  describe("compareBranches", () => {
    it("should compare two branches", () => {
      // Add messages to main
      engine.addMessage("Common message", "user");
      const commonNode = engine.getCurrentPosition().nodeId;

      // Create branch and add different message
      engine.createBranch("alt");
      engine.addMessage("Branch specific", "assistant");

      const diff = engine.compareBranches(engine.getBranches()[0].id, engine.getBranches()[1].id);

      expect(diff).not.toBeNull();
      expect(diff!.commonAncestorId).toBe(commonNode);
    });
  });

  describe("export and import", () => {
    it("should export conversation", async () => {
      engine.addMessage("Test message", "user");

      const exported = await engine.export();

      expect(exported.version).toBe("1.0");
      expect(exported.tree.nodes.length).toBeGreaterThan(0);
      expect(exported.tree.branches.length).toBeGreaterThan(0);
    });

    it("should import conversation", async () => {
      engine.addMessage("Original", "user");
      const exported = await engine.export();

      // Create new engine and import
      const newEngine = new ConversationEngine({
        storagePath: tempDir,
        maxBranches: 10,
        maxNodes: 100,
        autoSaveInterval: 60000,
        enableBranching: true,
      });
      await newEngine.initialize();
      await newEngine.import(exported);

      const messages = newEngine.getMessages();
      expect(messages.some((m) => m.content === "Original")).toBe(true);

      await newEngine.dispose();
    });
  });

  describe("statistics", () => {
    it("should return tree statistics", () => {
      engine.addMessage("Msg 1", "user");
      engine.addMessage("Msg 2", "assistant");
      engine.createBranch("alt");
      engine.addMessage("Msg 3", "user");

      const stats = engine.getStats();

      expect(stats.totalNodes).toBeGreaterThan(0);
      expect(stats.totalBranches).toBe(2);
      expect(stats.depth).toBeGreaterThan(0);
    });
  });

  describe("edge cases", () => {
    it("should handle empty content", () => {
      const node = engine.addMessage("", "user");
      expect(node.content).toBe("");
    });

    it("should handle long content", () => {
      const longContent = "A".repeat(10000);
      const node = engine.addMessage(longContent, "user");
      expect(node.content.length).toBe(10000);
    });

    it("should handle special characters", () => {
      const special = "Hello! @#$%^&*()\n\t\"'<>";
      const node = engine.addMessage(special, "user");
      expect(node.content).toBe(special);
    });

    it("should handle rapid message addition", () => {
      for (let i = 0; i < 50; i++) {
        engine.addMessage(`Message ${i}`, "user");
      }

      const stats = engine.getStats();
      expect(stats.totalNodes).toBe(51); // + root
    });
  });
});
