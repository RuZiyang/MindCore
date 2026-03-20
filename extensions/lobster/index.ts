import type {
  AnyAgentTool,
  MindCorePluginApi,
  MindCorePluginToolFactory,
} from "mindcore/plugin-sdk/lobster";
import { createLobsterTool } from "./src/lobster-tool.js";

export default function register(api: MindCorePluginApi) {
  api.registerTool(
    ((ctx) => {
      if (ctx.sandboxed) {
        return null;
      }
      return createLobsterTool(api) as AnyAgentTool;
    }) as MindCorePluginToolFactory,
    { optional: true },
  );
}
