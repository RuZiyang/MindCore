import { createPluginRuntimeStore } from "mindcore/plugin-sdk/compat";
import type { PluginRuntime } from "mindcore/plugin-sdk/googlechat";

const { setRuntime: setGoogleChatRuntime, getRuntime: getGoogleChatRuntime } =
  createPluginRuntimeStore<PluginRuntime>("Google Chat runtime not initialized");
export { getGoogleChatRuntime, setGoogleChatRuntime };
