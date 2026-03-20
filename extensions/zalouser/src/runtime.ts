import { createPluginRuntimeStore } from "mindcore/plugin-sdk/compat";
import type { PluginRuntime } from "mindcore/plugin-sdk/zalouser";

const { setRuntime: setZalouserRuntime, getRuntime: getZalouserRuntime } =
  createPluginRuntimeStore<PluginRuntime>("Zalouser runtime not initialized");
export { getZalouserRuntime, setZalouserRuntime };
