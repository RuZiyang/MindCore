import type { MindCorePluginApi } from "mindcore/plugin-sdk/synology-chat";
import { emptyPluginConfigSchema } from "mindcore/plugin-sdk/synology-chat";
import { synologyChatPlugin } from "./src/channel.js";
import { setSynologyRuntime } from "./src/runtime.js";

const plugin = {
  id: "synology-chat",
  name: "Synology Chat",
  description: "Native Synology Chat channel plugin for MindCore",
  configSchema: emptyPluginConfigSchema(),
  register(api: MindCorePluginApi) {
    setSynologyRuntime(api.runtime);
    api.registerChannel({ plugin: synologyChatPlugin });
  },
};

export default plugin;
