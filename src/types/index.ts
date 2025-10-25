import { z } from "zod";

export type ApiVersion = "v1" | "v2";

export const jsonRpcSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]),
  method: z.string(),
  params: z.array(z.any()).optional(),
});

export type JsonRpcRequest = z.infer<typeof jsonRpcSchema>;

// JSON-RPC Response
export interface JSONRPCResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: any;
  error?: {
    message: string;
  };
}
