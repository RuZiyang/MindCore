export const MINDCORE_CLI_ENV_VAR = "MINDCORE_CLI";
export const MINDCORE_CLI_ENV_VALUE = "1";

export function markMindCoreExecEnv<T extends Record<string, string | undefined>>(env: T): T {
  return {
    ...env,
    [MINDCORE_CLI_ENV_VAR]: MINDCORE_CLI_ENV_VALUE,
  };
}

export function ensureMindCoreExecMarkerOnProcess(
  env: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  env[MINDCORE_CLI_ENV_VAR] = MINDCORE_CLI_ENV_VALUE;
  return env;
}
