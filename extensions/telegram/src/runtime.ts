import { createPluginRuntimeStore } from "mindcore/plugin-sdk/compat";
import type { PluginRuntime } from "mindcore/plugin-sdk/core";

const { setRuntime: setTelegramRuntime, getRuntime: getTelegramRuntime } =
  createPluginRuntimeStore<PluginRuntime>("Telegram runtime not initialized");
export { getTelegramRuntime, setTelegramRuntime };
