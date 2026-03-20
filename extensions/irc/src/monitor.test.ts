import { describe, expect, it } from "vitest";
import { resolveIrcInboundTarget } from "./monitor.js";

describe("irc monitor inbound target", () => {
  it("keeps channel target for group messages", () => {
    expect(
      resolveIrcInboundTarget({
        target: "#mindcore",
        senderNick: "alice",
      }),
    ).toEqual({
      isGroup: true,
      target: "#mindcore",
      rawTarget: "#mindcore",
    });
  });

  it("maps DM target to sender nick and preserves raw target", () => {
    expect(
      resolveIrcInboundTarget({
        target: "mindcore-bot",
        senderNick: "alice",
      }),
    ).toEqual({
      isGroup: false,
      target: "alice",
      rawTarget: "mindcore-bot",
    });
  });

  it("falls back to raw target when sender nick is empty", () => {
    expect(
      resolveIrcInboundTarget({
        target: "mindcore-bot",
        senderNick: " ",
      }),
    ).toEqual({
      isGroup: false,
      target: "mindcore-bot",
      rawTarget: "mindcore-bot",
    });
  });
});
