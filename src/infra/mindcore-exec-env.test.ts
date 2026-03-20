import { describe, expect, it } from "vitest";
import {
  ensureMindCoreExecMarkerOnProcess,
  markMindCoreExecEnv,
  MINDCORE_CLI_ENV_VALUE,
  MINDCORE_CLI_ENV_VAR,
} from "./mindcore-exec-env.js";

describe("markMindCoreExecEnv", () => {
  it("returns a cloned env object with the exec marker set", () => {
    const env = { PATH: "/usr/bin", MINDCORE_CLI: "0" };
    const marked = markMindCoreExecEnv(env);

    expect(marked).toEqual({
      PATH: "/usr/bin",
      MINDCORE_CLI: MINDCORE_CLI_ENV_VALUE,
    });
    expect(marked).not.toBe(env);
    expect(env.MINDCORE_CLI).toBe("0");
  });
});

describe("ensureMindCoreExecMarkerOnProcess", () => {
  it("mutates and returns the provided process env", () => {
    const env: NodeJS.ProcessEnv = { PATH: "/usr/bin" };

    expect(ensureMindCoreExecMarkerOnProcess(env)).toBe(env);
    expect(env[MINDCORE_CLI_ENV_VAR]).toBe(MINDCORE_CLI_ENV_VALUE);
  });

  it("defaults to mutating process.env when no env object is provided", () => {
    const previous = process.env[MINDCORE_CLI_ENV_VAR];
    delete process.env[MINDCORE_CLI_ENV_VAR];

    try {
      expect(ensureMindCoreExecMarkerOnProcess()).toBe(process.env);
      expect(process.env[MINDCORE_CLI_ENV_VAR]).toBe(MINDCORE_CLI_ENV_VALUE);
    } finally {
      if (previous === undefined) {
        delete process.env[MINDCORE_CLI_ENV_VAR];
      } else {
        process.env[MINDCORE_CLI_ENV_VAR] = previous;
      }
    }
  });
});
