// Narrow plugin-sdk surface for the bundled diffs plugin.
// Keep this list additive and scoped to symbols used under extensions/diffs.

export type { MindCoreConfig } from "../config/config.js";
export { resolvePreferredMindCoreTmpDir } from "../infra/tmp-mindcore-dir.js";
export type {
  AnyAgentTool,
  MindCorePluginApi,
  MindCorePluginConfigSchema,
  PluginLogger,
} from "../plugins/types.js";
