import { createPluginRuntimeStore } from "mindcore/plugin-sdk/compat";
import type { PluginRuntime } from "mindcore/plugin-sdk/mattermost";

const { setRuntime: setMattermostRuntime, getRuntime: getMattermostRuntime } =
  createPluginRuntimeStore<PluginRuntime>("Mattermost runtime not initialized");
export { getMattermostRuntime, setMattermostRuntime };
