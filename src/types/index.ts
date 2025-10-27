import { Address, getAddress, Hex } from "viem";
import { UserOperation } from "viem/account-abstraction";
import { z } from "zod";

export type ApiVersion = "v1" | "v2";

export const jsonRpcSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]),
  method: z.string(),
  params: z.array(z.any()).optional(),
});

export type JsonRpcRequest = z.infer<typeof jsonRpcSchema>;

export const paymasterRequestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]),
  method: z.string(),
  params: z.array(z.any()).optional(),
});

export type PaymasterRequest = z.infer<typeof paymasterRequestSchema>;

// JSON-RPC Response
export interface JSONRPCResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: any;
  error?: {
    message: string;
  };
}

const hexDataPattern = /^0x[0-9A-Fa-f]*$/;
const addressPattern = /^0x[0-9,a-f,A-F]{40}$/;
export const hexData32Pattern = /^0x([0-9a-fA-F][0-9a-fA-F]){32}$/;
export const commaSeperatedAddressPattern =
  /^(0x[0-9a-fA-F]{40})(,\s*(0x[0-9a-fA-F]{40}))*$/;

export const addressSchema = z
  .string()
  .regex(addressPattern, { message: "not a valid hex address" })
  .transform((val) => getAddress(val));

export const supportedEntryPointsSchema = z.object({
  method: z.literal("pm_supportedEntryPoints"),
  params: z.tuple([]),
  result: z.array(addressSchema),
});

export const getPaymasterStubDataSchema = z.object({
  method: z.literal("pm_getPaymasterStubData"),
  params: z.tuple([
    z.custom<UserOperation<"0.7">>(),
    addressSchema,
    z.custom<Hex>(),
  ]),
  result: z.object({
    paymaster: z.custom<Address>(),
    paymasterData: z.custom<Hex>(),
    paymasterVerificationGasLimit: z.custom<Hex>().optional(),
    paymasterPostOpGasLimit: z.custom<Hex>().optional(),
    preVerificationGas: z.custom<Hex>().optional(),
    verificationGasLimit: z.custom<Hex>().optional(),
    callGasLimit: z.custom<Hex>().optional(),
  }),
});

export const getPaymasterDataSchema = z.object({
  method: z.literal("pm_getPaymasterData"),
  params: z.tuple([
    z.custom<UserOperation<"0.7">>(),
    addressSchema,
    z.custom<Hex>(),
  ]),
  result: z.object({
    paymaster: z.custom<Address>(),
    paymasterData: z.custom<Hex>(),
    paymasterVerificationGasLimit: z.custom<Hex>().optional(),
    paymasterPostOpGasLimit: z.custom<Hex>().optional(),
    preVerificationGas: z.custom<Hex>().optional(),
    verificationGasLimit: z.custom<Hex>().optional(),
    callGasLimit: z.custom<Hex>().optional(),
  }),
});
