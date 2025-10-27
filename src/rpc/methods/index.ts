import type { RpcHandler } from "../rpcHandler";
import { pmGetPaymasterData } from "./pm_getPaymasterData";
import { pmGetPaymasterStubData } from "./pm_getPaymasterStubData";
import { pmSupportedEntryPointsHandler } from "./pm_supportedEntryPoints";

export function registerHandlers(rpcHandler: RpcHandler) {
  rpcHandler.registerHandler(pmSupportedEntryPointsHandler);
  rpcHandler.registerHandler(pmGetPaymasterStubData);
  rpcHandler.registerHandler(pmGetPaymasterData);
}
