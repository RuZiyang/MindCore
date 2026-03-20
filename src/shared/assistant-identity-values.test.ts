import { describe, expect, it } from "vitest";
import { coerceIdentityValue } from "./assistant-identity-values.js";

describe("shared/assistant-identity-values", () => {
  it("returns undefined for missing or blank values", () => {
    expect(coerceIdentityValue(undefined, 10)).toBeUndefined();
    expect(coerceIdentityValue("   ", 10)).toBeUndefined();
    expect(coerceIdentityValue(42 as unknown as string, 10)).toBeUndefined();
  });

  it("trims values and preserves strings within the limit", () => {
    expect(coerceIdentityValue("  MindCore  ", 20)).toBe("MindCore");
    expect(coerceIdentityValue("  MindCore  ", 8)).toBe("MindCore");
  });

  it("truncates overlong trimmed values at the exact limit", () => {
    expect(coerceIdentityValue("  MindCore Assistant  ", 8)).toBe("MindCore");
  });

  it("returns an empty string when truncating to a zero-length limit", () => {
    expect(coerceIdentityValue("  MindCore  ", 0)).toBe("");
    expect(coerceIdentityValue("  MindCore  ", -1)).toBe("OpenCla");
  });
});
