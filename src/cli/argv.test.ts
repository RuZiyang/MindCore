import { describe, expect, it } from "vitest";
import {
  buildParseArgv,
  getFlagValue,
  getCommandPath,
  getCommandPositionalsWithRootOptions,
  getCommandPathWithRootOptions,
  getPrimaryCommand,
  getPositiveIntFlagValue,
  getVerboseFlag,
  hasHelpOrVersion,
  hasFlag,
  isRootHelpInvocation,
  isRootVersionInvocation,
  shouldMigrateState,
  shouldMigrateStateFromPath,
} from "./argv.js";

describe("argv helpers", () => {
  it.each([
    {
      name: "help flag",
      argv: ["node", "mindcore", "--help"],
      expected: true,
    },
    {
      name: "version flag",
      argv: ["node", "mindcore", "-V"],
      expected: true,
    },
    {
      name: "normal command",
      argv: ["node", "mindcore", "status"],
      expected: false,
    },
    {
      name: "root -v alias",
      argv: ["node", "mindcore", "-v"],
      expected: true,
    },
    {
      name: "root -v alias with profile",
      argv: ["node", "mindcore", "--profile", "work", "-v"],
      expected: true,
    },
    {
      name: "root -v alias with log-level",
      argv: ["node", "mindcore", "--log-level", "debug", "-v"],
      expected: true,
    },
    {
      name: "subcommand -v should not be treated as version",
      argv: ["node", "mindcore", "acp", "-v"],
      expected: false,
    },
    {
      name: "root -v alias with equals profile",
      argv: ["node", "mindcore", "--profile=work", "-v"],
      expected: true,
    },
    {
      name: "subcommand path after global root flags should not be treated as version",
      argv: ["node", "mindcore", "--dev", "skills", "list", "-v"],
      expected: false,
    },
  ])("detects help/version flags: $name", ({ argv, expected }) => {
    expect(hasHelpOrVersion(argv)).toBe(expected);
  });

  it.each([
    {
      name: "root --version",
      argv: ["node", "mindcore", "--version"],
      expected: true,
    },
    {
      name: "root -V",
      argv: ["node", "mindcore", "-V"],
      expected: true,
    },
    {
      name: "root -v alias with profile",
      argv: ["node", "mindcore", "--profile", "work", "-v"],
      expected: true,
    },
    {
      name: "subcommand version flag",
      argv: ["node", "mindcore", "status", "--version"],
      expected: false,
    },
    {
      name: "unknown root flag with version",
      argv: ["node", "mindcore", "--unknown", "--version"],
      expected: false,
    },
  ])("detects root-only version invocations: $name", ({ argv, expected }) => {
    expect(isRootVersionInvocation(argv)).toBe(expected);
  });

  it.each([
    {
      name: "root --help",
      argv: ["node", "mindcore", "--help"],
      expected: true,
    },
    {
      name: "root -h",
      argv: ["node", "mindcore", "-h"],
      expected: true,
    },
    {
      name: "root --help with profile",
      argv: ["node", "mindcore", "--profile", "work", "--help"],
      expected: true,
    },
    {
      name: "subcommand --help",
      argv: ["node", "mindcore", "status", "--help"],
      expected: false,
    },
    {
      name: "help before subcommand token",
      argv: ["node", "mindcore", "--help", "status"],
      expected: false,
    },
    {
      name: "help after -- terminator",
      argv: ["node", "mindcore", "nodes", "run", "--", "git", "--help"],
      expected: false,
    },
    {
      name: "unknown root flag before help",
      argv: ["node", "mindcore", "--unknown", "--help"],
      expected: false,
    },
    {
      name: "unknown root flag after help",
      argv: ["node", "mindcore", "--help", "--unknown"],
      expected: false,
    },
  ])("detects root-only help invocations: $name", ({ argv, expected }) => {
    expect(isRootHelpInvocation(argv)).toBe(expected);
  });

  it.each([
    {
      name: "single command with trailing flag",
      argv: ["node", "mindcore", "status", "--json"],
      expected: ["status"],
    },
    {
      name: "two-part command",
      argv: ["node", "mindcore", "agents", "list"],
      expected: ["agents", "list"],
    },
    {
      name: "terminator cuts parsing",
      argv: ["node", "mindcore", "status", "--", "ignored"],
      expected: ["status"],
    },
  ])("extracts command path: $name", ({ argv, expected }) => {
    expect(getCommandPath(argv, 2)).toEqual(expected);
  });

  it("extracts command path while skipping known root option values", () => {
    expect(
      getCommandPathWithRootOptions(
        ["node", "mindcore", "--profile", "work", "--no-color", "config", "validate"],
        2,
      ),
    ).toEqual(["config", "validate"]);
  });

  it("extracts routed config get positionals with interleaved root options", () => {
    expect(
      getCommandPositionalsWithRootOptions(
        ["node", "mindcore", "config", "get", "--log-level", "debug", "update.channel", "--json"],
        {
          commandPath: ["config", "get"],
          booleanFlags: ["--json"],
        },
      ),
    ).toEqual(["update.channel"]);
  });

  it("extracts routed config unset positionals with interleaved root options", () => {
    expect(
      getCommandPositionalsWithRootOptions(
        ["node", "mindcore", "config", "unset", "--profile", "work", "update.channel"],
        {
          commandPath: ["config", "unset"],
        },
      ),
    ).toEqual(["update.channel"]);
  });

  it("returns null when routed command sees unknown options", () => {
    expect(
      getCommandPositionalsWithRootOptions(
        ["node", "mindcore", "config", "get", "--mystery", "value", "update.channel"],
        {
          commandPath: ["config", "get"],
          booleanFlags: ["--json"],
        },
      ),
    ).toBeNull();
  });

  it.each([
    {
      name: "returns first command token",
      argv: ["node", "mindcore", "agents", "list"],
      expected: "agents",
    },
    {
      name: "returns null when no command exists",
      argv: ["node", "mindcore"],
      expected: null,
    },
    {
      name: "skips known root option values",
      argv: ["node", "mindcore", "--log-level", "debug", "status"],
      expected: "status",
    },
  ])("returns primary command: $name", ({ argv, expected }) => {
    expect(getPrimaryCommand(argv)).toBe(expected);
  });

  it.each([
    {
      name: "detects flag before terminator",
      argv: ["node", "mindcore", "status", "--json"],
      flag: "--json",
      expected: true,
    },
    {
      name: "ignores flag after terminator",
      argv: ["node", "mindcore", "--", "--json"],
      flag: "--json",
      expected: false,
    },
  ])("parses boolean flags: $name", ({ argv, flag, expected }) => {
    expect(hasFlag(argv, flag)).toBe(expected);
  });

  it.each([
    {
      name: "value in next token",
      argv: ["node", "mindcore", "status", "--timeout", "5000"],
      expected: "5000",
    },
    {
      name: "value in equals form",
      argv: ["node", "mindcore", "status", "--timeout=2500"],
      expected: "2500",
    },
    {
      name: "missing value",
      argv: ["node", "mindcore", "status", "--timeout"],
      expected: null,
    },
    {
      name: "next token is another flag",
      argv: ["node", "mindcore", "status", "--timeout", "--json"],
      expected: null,
    },
    {
      name: "flag appears after terminator",
      argv: ["node", "mindcore", "--", "--timeout=99"],
      expected: undefined,
    },
  ])("extracts flag values: $name", ({ argv, expected }) => {
    expect(getFlagValue(argv, "--timeout")).toBe(expected);
  });

  it("parses verbose flags", () => {
    expect(getVerboseFlag(["node", "mindcore", "status", "--verbose"])).toBe(true);
    expect(getVerboseFlag(["node", "mindcore", "status", "--debug"])).toBe(false);
    expect(getVerboseFlag(["node", "mindcore", "status", "--debug"], { includeDebug: true })).toBe(
      true,
    );
  });

  it.each([
    {
      name: "missing flag",
      argv: ["node", "mindcore", "status"],
      expected: undefined,
    },
    {
      name: "missing value",
      argv: ["node", "mindcore", "status", "--timeout"],
      expected: null,
    },
    {
      name: "valid positive integer",
      argv: ["node", "mindcore", "status", "--timeout", "5000"],
      expected: 5000,
    },
    {
      name: "invalid integer",
      argv: ["node", "mindcore", "status", "--timeout", "nope"],
      expected: undefined,
    },
  ])("parses positive integer flag values: $name", ({ argv, expected }) => {
    expect(getPositiveIntFlagValue(argv, "--timeout")).toBe(expected);
  });

  it("builds parse argv from raw args", () => {
    const cases = [
      {
        rawArgs: ["node", "mindcore", "status"],
        expected: ["node", "mindcore", "status"],
      },
      {
        rawArgs: ["node-22", "mindcore", "status"],
        expected: ["node-22", "mindcore", "status"],
      },
      {
        rawArgs: ["node-22.2.0.exe", "mindcore", "status"],
        expected: ["node-22.2.0.exe", "mindcore", "status"],
      },
      {
        rawArgs: ["node-22.2", "mindcore", "status"],
        expected: ["node-22.2", "mindcore", "status"],
      },
      {
        rawArgs: ["node-22.2.exe", "mindcore", "status"],
        expected: ["node-22.2.exe", "mindcore", "status"],
      },
      {
        rawArgs: ["/usr/bin/node-22.2.0", "mindcore", "status"],
        expected: ["/usr/bin/node-22.2.0", "mindcore", "status"],
      },
      {
        rawArgs: ["node24", "mindcore", "status"],
        expected: ["node24", "mindcore", "status"],
      },
      {
        rawArgs: ["/usr/bin/node24", "mindcore", "status"],
        expected: ["/usr/bin/node24", "mindcore", "status"],
      },
      {
        rawArgs: ["node24.exe", "mindcore", "status"],
        expected: ["node24.exe", "mindcore", "status"],
      },
      {
        rawArgs: ["nodejs", "mindcore", "status"],
        expected: ["nodejs", "mindcore", "status"],
      },
      {
        rawArgs: ["node-dev", "mindcore", "status"],
        expected: ["node", "mindcore", "node-dev", "mindcore", "status"],
      },
      {
        rawArgs: ["mindcore", "status"],
        expected: ["node", "mindcore", "status"],
      },
      {
        rawArgs: ["bun", "src/entry.ts", "status"],
        expected: ["bun", "src/entry.ts", "status"],
      },
    ] as const;

    for (const testCase of cases) {
      const parsed = buildParseArgv({
        programName: "mindcore",
        rawArgs: [...testCase.rawArgs],
      });
      expect(parsed).toEqual([...testCase.expected]);
    }
  });

  it("builds parse argv from fallback args", () => {
    const fallbackArgv = buildParseArgv({
      programName: "mindcore",
      fallbackArgv: ["status"],
    });
    expect(fallbackArgv).toEqual(["node", "mindcore", "status"]);
  });

  it("decides when to migrate state", () => {
    const nonMutatingArgv = [
      ["node", "mindcore", "status"],
      ["node", "mindcore", "health"],
      ["node", "mindcore", "sessions"],
      ["node", "mindcore", "config", "get", "update"],
      ["node", "mindcore", "config", "unset", "update"],
      ["node", "mindcore", "models", "list"],
      ["node", "mindcore", "models", "status"],
      ["node", "mindcore", "memory", "status"],
      ["node", "mindcore", "agent", "--message", "hi"],
    ] as const;
    const mutatingArgv = [
      ["node", "mindcore", "agents", "list"],
      ["node", "mindcore", "message", "send"],
    ] as const;

    for (const argv of nonMutatingArgv) {
      expect(shouldMigrateState([...argv])).toBe(false);
    }
    for (const argv of mutatingArgv) {
      expect(shouldMigrateState([...argv])).toBe(true);
    }
  });

  it.each([
    { path: ["status"], expected: false },
    { path: ["config", "get"], expected: false },
    { path: ["models", "status"], expected: false },
    { path: ["agents", "list"], expected: true },
  ])("reuses command path for migrate state decisions: $path", ({ path, expected }) => {
    expect(shouldMigrateStateFromPath(path)).toBe(expected);
  });
});
