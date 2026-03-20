import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatCliCommand } from "./command-format.js";
import { applyCliProfileEnv, parseCliProfileArgs } from "./profile.js";

describe("parseCliProfileArgs", () => {
  it("leaves gateway --dev for subcommands", () => {
    const res = parseCliProfileArgs([
      "node",
      "mindcore",
      "gateway",
      "--dev",
      "--allow-unconfigured",
    ]);
    if (!res.ok) {
      throw new Error(res.error);
    }
    expect(res.profile).toBeNull();
    expect(res.argv).toEqual(["node", "mindcore", "gateway", "--dev", "--allow-unconfigured"]);
  });

  it("still accepts global --dev before subcommand", () => {
    const res = parseCliProfileArgs(["node", "mindcore", "--dev", "gateway"]);
    if (!res.ok) {
      throw new Error(res.error);
    }
    expect(res.profile).toBe("dev");
    expect(res.argv).toEqual(["node", "mindcore", "gateway"]);
  });

  it("parses --profile value and strips it", () => {
    const res = parseCliProfileArgs(["node", "mindcore", "--profile", "work", "status"]);
    if (!res.ok) {
      throw new Error(res.error);
    }
    expect(res.profile).toBe("work");
    expect(res.argv).toEqual(["node", "mindcore", "status"]);
  });

  it("rejects missing profile value", () => {
    const res = parseCliProfileArgs(["node", "mindcore", "--profile"]);
    expect(res.ok).toBe(false);
  });

  it.each([
    ["--dev first", ["node", "mindcore", "--dev", "--profile", "work", "status"]],
    ["--profile first", ["node", "mindcore", "--profile", "work", "--dev", "status"]],
  ])("rejects combining --dev with --profile (%s)", (_name, argv) => {
    const res = parseCliProfileArgs(argv);
    expect(res.ok).toBe(false);
  });
});

describe("applyCliProfileEnv", () => {
  it("fills env defaults for dev profile", () => {
    const env: Record<string, string | undefined> = {};
    applyCliProfileEnv({
      profile: "dev",
      env,
      homedir: () => "/home/peter",
    });
    const expectedStateDir = path.join(path.resolve("/home/peter"), ".mindcore-dev");
    expect(env.MINDCORE_PROFILE).toBe("dev");
    expect(env.MINDCORE_STATE_DIR).toBe(expectedStateDir);
    expect(env.MINDCORE_CONFIG_PATH).toBe(path.join(expectedStateDir, "mindcore.json"));
    expect(env.MINDCORE_GATEWAY_PORT).toBe("19001");
  });

  it("does not override explicit env values", () => {
    const env: Record<string, string | undefined> = {
      MINDCORE_STATE_DIR: "/custom",
      MINDCORE_GATEWAY_PORT: "19099",
    };
    applyCliProfileEnv({
      profile: "dev",
      env,
      homedir: () => "/home/peter",
    });
    expect(env.MINDCORE_STATE_DIR).toBe("/custom");
    expect(env.MINDCORE_GATEWAY_PORT).toBe("19099");
    expect(env.MINDCORE_CONFIG_PATH).toBe(path.join("/custom", "mindcore.json"));
  });

  it("uses MINDCORE_HOME when deriving profile state dir", () => {
    const env: Record<string, string | undefined> = {
      MINDCORE_HOME: "/srv/mindcore-home",
      HOME: "/home/other",
    };
    applyCliProfileEnv({
      profile: "work",
      env,
      homedir: () => "/home/fallback",
    });

    const resolvedHome = path.resolve("/srv/mindcore-home");
    expect(env.MINDCORE_STATE_DIR).toBe(path.join(resolvedHome, ".mindcore-work"));
    expect(env.MINDCORE_CONFIG_PATH).toBe(
      path.join(resolvedHome, ".mindcore-work", "mindcore.json"),
    );
  });
});

describe("formatCliCommand", () => {
  it.each([
    {
      name: "no profile is set",
      cmd: "mindcore doctor --fix",
      env: {},
      expected: "mindcore doctor --fix",
    },
    {
      name: "profile is default",
      cmd: "mindcore doctor --fix",
      env: { MINDCORE_PROFILE: "default" },
      expected: "mindcore doctor --fix",
    },
    {
      name: "profile is Default (case-insensitive)",
      cmd: "mindcore doctor --fix",
      env: { MINDCORE_PROFILE: "Default" },
      expected: "mindcore doctor --fix",
    },
    {
      name: "profile is invalid",
      cmd: "mindcore doctor --fix",
      env: { MINDCORE_PROFILE: "bad profile" },
      expected: "mindcore doctor --fix",
    },
    {
      name: "--profile is already present",
      cmd: "mindcore --profile work doctor --fix",
      env: { MINDCORE_PROFILE: "work" },
      expected: "mindcore --profile work doctor --fix",
    },
    {
      name: "--dev is already present",
      cmd: "mindcore --dev doctor",
      env: { MINDCORE_PROFILE: "dev" },
      expected: "mindcore --dev doctor",
    },
  ])("returns command unchanged when $name", ({ cmd, env, expected }) => {
    expect(formatCliCommand(cmd, env)).toBe(expected);
  });

  it("inserts --profile flag when profile is set", () => {
    expect(formatCliCommand("mindcore doctor --fix", { MINDCORE_PROFILE: "work" })).toBe(
      "mindcore --profile work doctor --fix",
    );
  });

  it("trims whitespace from profile", () => {
    expect(formatCliCommand("mindcore doctor --fix", { MINDCORE_PROFILE: "  jbmindcore  " })).toBe(
      "mindcore --profile jbmindcore doctor --fix",
    );
  });

  it("handles command with no args after mindcore", () => {
    expect(formatCliCommand("mindcore", { MINDCORE_PROFILE: "test" })).toBe(
      "mindcore --profile test",
    );
  });

  it("handles pnpm wrapper", () => {
    expect(formatCliCommand("pnpm mindcore doctor", { MINDCORE_PROFILE: "work" })).toBe(
      "pnpm mindcore --profile work doctor",
    );
  });
});
