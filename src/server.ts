import { Hono } from "hono";
import type { Context } from "hono";
import { toHex } from "viem";
import type { AppConfig } from "./config";
import type { RpcHandler } from "./rpc/rpcHandler";
import {
  JSONRPCResponse,
  jsonRpcSchema,
  PaymasterRequest,
  paymasterRequestSchema,
} from "./types";
import { _statusCode, APIError, getChainName, redactUrl } from "./utils";
import { cors } from "hono/cors";

const originalJsonStringify = JSON.stringify;

JSON.stringify = (
  value: any,
  replacer?:
    | ((this: any, key: string, value: any) => any)
    | (string | number)[]
    | null,
  space?: string | number
): string => {
  const bigintReplacer = (_key: string, value: any): any => {
    if (typeof value === "bigint") {
      return toHex(value);
    }
    return value;
  };

  const wrapperReplacer = (key: string, value: any): any => {
    if (typeof replacer === "function") {
      value = replacer(key, value);
    } else if (Array.isArray(replacer)) {
      if (!replacer.includes(key)) {
        return;
      }
    }
    return bigintReplacer(key, value);
  };

  return originalJsonStringify(value, wrapperReplacer, space);
};

export class Server {
  private readonly config: AppConfig;
  private readonly app: Hono;
  private readonly rpcEndpoint: RpcHandler;

  constructor({
    config,
    rpcEndpoint,
  }: {
    config: AppConfig;
    rpcEndpoint: RpcHandler;
  }) {
    this.config = config;
    this.rpcEndpoint = rpcEndpoint;
    this.app = new Hono();
    this.app.use("/*", cors());

    this.app.get("/health", this.healthCheck.bind(this));

    this.app.post("/rpc", this.handleRpc.bind(this));
    this.app.post("/:version/rpc", this.handleRpc.bind(this));
  }

  /**
   * Start the server
   */
  public start(): void {
    console.log(`[Server] Starting server on port ${this.config.port}...`);

    Bun.serve({
      port: this.config.port,
      fetch: this.app.fetch,
    });

    console.log(
      `[Server] Server running at http://localhost:${this.config.port}`
    );

    this.logSupportedNetworks();
  }

  private logSupportedNetworks(): void {
    const { supportedNetworks } = this.config;

    console.log(`[Server] Supported networks (${supportedNetworks.length}):`);

    if (supportedNetworks.length === 0) {
      console.log("[Server]   (none configured) every request will be rejected");
      return;
    }

    for (const network of supportedNetworks) {
      console.log(
        `[Server]   • ${getChainName(network.chainId)} (${network.chainId})`
      );
      console.log(`[Server]     paymaster  ${network.paymasterAddress}`);
      console.log(`[Server]     entryPoint ${network.entryPoint}`);
    }
  }

  public async healthCheck(c: Context): Promise<Response> {
    return c.text("OK", 200);
  }

  private async handleRpc(c: Context): Promise<Response> {
    let requestId: number | string | null = null;

    try {
      // Validate content-type header
      const contentType = c.req.header("content-type");
      if (contentType !== "application/json") {
        throw new APIError("BAD_REQUEST", {
          message:
            "invalid content-type, content-type must be application/json",
          code: "invalid content-type".replace(" ", "_").toUpperCase(),
        });
      }
      const body = await c.req.json();

      const jsonRpcParsing = jsonRpcSchema.safeParse(body);
      if (!jsonRpcParsing.success) {
        throw new APIError("BAD_REQUEST", {
          message: "invalid JSON-RPC request",
        });
      }

      const jsonRpcRequest = jsonRpcParsing.data;
      requestId = jsonRpcRequest.id;

      const paymasterRequestParsing =
        paymasterRequestSchema.safeParse(jsonRpcRequest);
      if (!paymasterRequestParsing.success) {
        paymasterRequestParsing.error.message;
        throw new APIError("BAD_REQUEST", {
          message: paymasterRequestParsing.error.message,
        });
      }

      const bundlerRequest: PaymasterRequest = paymasterRequestParsing.data;

      console.log(`[RPC] Incoming request: ${bundlerRequest.method}`);

      // Handle the request
      const result = await this.rpcEndpoint.handleMethod(bundlerRequest, "v1");

      const jsonRpcResponse: JSONRPCResponse = {
        jsonrpc: "2.0",
        id: jsonRpcRequest.id,
        result,
      };

      console.log(`[RPC] Sent reply: ${bundlerRequest.method}`);

      return c.json(jsonRpcResponse, 200);
    } catch (err) {
      if (err instanceof APIError) {
        const rpcError: JSONRPCResponse = {
          jsonrpc: "2.0",
          id: requestId,
          error: {
            message: err.message,
          },
        };
        const statusCode = err.statusCode as
          | 200
          | 201
          | 400
          | 401
          | 402
          | 403
          | 404
          | 409
          | 500;
        console.error("[RPC] Error:", rpcError);
        return c.json(rpcError, statusCode);
      } else if (err instanceof Error) {
        const rpcError: JSONRPCResponse = {
          jsonrpc: "2.0",
          id: requestId,
          error: {
            message: err.message,
          },
        };
        console.error("[RPC] Error (non-rpc):", err);
        return c.json(rpcError, 400);
      } else {
        const rpcError: JSONRPCResponse = {
          jsonrpc: "2.0",
          id: requestId,
          error: {
            message: "Unknown error",
          },
        };
        console.error("[RPC] Error (unknown):", err);
        return c.json(rpcError, 500);
      }
    }
  }
}
