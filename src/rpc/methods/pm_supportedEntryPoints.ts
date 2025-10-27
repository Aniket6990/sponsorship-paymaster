import { supportedEntryPointsSchema } from "../../types";
import { createMethodHandler } from "../createMethodHandler";

export const pmSupportedEntryPointsHandler = createMethodHandler({
  method: "pm_supportedEntryPoints",
  schema: supportedEntryPointsSchema,
  handler: ({ rpcHandler }) => {
    return rpcHandler.config.entrypoints;
  },
});
