import { z } from "zod";
import type { AppConfig } from "../config";
import type { ApiVersion, PaymasterRequest } from "../types";
import { APIError } from "../utils";
import { MethodHandler } from "./createMethodHandler";
import { registerHandlers } from "./methods";

export class RpcHandler {
  public readonly config: AppConfig;

  private readonly methodHandlers: Map<string, MethodHandler>;

  constructor(config: AppConfig) {
    this.config = config;

    this.methodHandlers = new Map();

    registerHandlers(this);
  }

  registerHandler(handler: MethodHandler) {
    this.methodHandlers.set(handler.method, handler);
  }

  async handleMethod(request: PaymasterRequest, apiVersion: ApiVersion) {
    const handler = this.methodHandlers.get(request.method);
    if (!handler) {
      throw new APIError("BAD_REQUEST", {
        message: "Method not supported",
      });
    }

    return await handler.handler({
      rpcHandler: this,
      params: request.params,
      apiVersion,
    });
  }
}
