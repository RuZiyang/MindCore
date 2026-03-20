import type { MindCoreConfig } from "./config.js";

export function ensurePluginAllowlisted(cfg: MindCoreConfig, pluginId: string): MindCoreConfig {
  const allow = cfg.plugins?.allow;
  if (!Array.isArray(allow) || allow.includes(pluginId)) {
    return cfg;
  }
  return {
    ...cfg,
    plugins: {
      ...cfg.plugins,
      allow: [...allow, pluginId],
    },
  };
}
