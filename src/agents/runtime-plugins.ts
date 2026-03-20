import type { MindCoreConfig } from "../config/config.js";
import { loadMindCorePlugins } from "../plugins/loader.js";
import { resolveUserPath } from "../utils.js";

export function ensureRuntimePluginsLoaded(params: {
  config?: MindCoreConfig;
  workspaceDir?: string | null;
}): void {
  const workspaceDir =
    typeof params.workspaceDir === "string" && params.workspaceDir.trim()
      ? resolveUserPath(params.workspaceDir)
      : undefined;

  loadMindCorePlugins({
    config: params.config,
    workspaceDir,
  });
}
