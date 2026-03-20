import type { MindCorePluginApi } from "mindcore/plugin-sdk/googlechat";
import { emptyPluginConfigSchema } from "mindcore/plugin-sdk/googlechat";
import { googlechatPlugin } from "./src/channel.js";
import { setGoogleChatRuntime } from "./src/runtime.js";

const plugin = {
  id: "googlechat",
  name: "Google Chat",
  description: "MindCore Google Chat channel plugin",
  configSchema: emptyPluginConfigSchema(),
  register(api: MindCorePluginApi) {
    setGoogleChatRuntime(api.runtime);
    api.registerChannel(googlechatPlugin);
  },
};

export default plugin;
