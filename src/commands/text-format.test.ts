import { describe, expect, it } from "vitest";
import { shortenText } from "./text-format.js";

describe("shortenText", () => {
  it("returns original text when it fits", () => {
    expect(shortenText("mindcore", 16)).toBe("mindcore");
  });

  it("truncates and appends ellipsis when over limit", () => {
    expect(shortenText("mindcore-status-output", 10)).toBe("mindcore-…");
  });

  it("counts multi-byte characters correctly", () => {
    expect(shortenText("hello🙂world", 7)).toBe("hello🙂…");
  });
});
