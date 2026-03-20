import {
  createPluginBackedWebSearchProvider,
  getTopLevelCredentialValue,
  setTopLevelCredentialValue,
} from "../../src/agents/tools/web-search-plugin-factory.js";
import { emptyPluginConfigSchema } from "../../src/plugins/config-schema.js";
import type { MindCorePluginApi } from "../../src/plugins/types.js";

const bravePlugin = {
  id: "brave",
  name: "Brave Plugin",
  description: "Bundled Brave plugin",
  configSchema: emptyPluginConfigSchema(),
  register(api: MindCorePluginApi) {
    api.registerWebSearchProvider(
      createPluginBackedWebSearchProvider({
        id: "brave",
        label: "Brave Search",
        hint: "Structured results · country/language/time filters",
        envVars: ["BRAVE_API_KEY"],
        placeholder: "BSA...",
        signupUrl: "https://brave.com/search/api/",
        docsUrl: "https://docs.mindcore.ai/brave-search",
        autoDetectOrder: 10,
        getCredentialValue: getTopLevelCredentialValue,
        setCredentialValue: setTopLevelCredentialValue,
      }),
    );
  },
};

export default bravePlugin;
