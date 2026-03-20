import { createPluginRuntimeStore } from "mindcore/plugin-sdk/compat";
import type { PluginRuntime } from "mindcore/plugin-sdk/msteams";

const { setRuntime: setMSTeamsRuntime, getRuntime: getMSTeamsRuntime } =
  createPluginRuntimeStore<PluginRuntime>("MSTeams runtime not initialized");
export { getMSTeamsRuntime, setMSTeamsRuntime };
