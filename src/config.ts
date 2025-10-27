import { z } from "zod";
import { addressSchema, commaSeperatedAddressPattern } from "./types";
import { Address, Hex, hexToBigInt } from "viem";

export const appConfigSchema = z.object({
  port: z.number(),
  signerPrivateKey: z.string(),
  signerAddress: z.string(),
  entrypoints: z
    .string()
    .regex(commaSeperatedAddressPattern)
    .transform((val) => {
      const addresses = val.split(",");
      const validatedAddresses = addresses.map(
        (address) => addressSchema.parse(address.trim()) // Trimming to handle spaces after commas
      );
      return validatedAddresses;
    }),
  paymasterVerificationGasLimit: z.string().transform((val) => {
    return hexToBigInt(val as Hex);
  }),
  supportedNetworks: z.array(
    z.object({
      chainId: z.number(),
      rpc: z.url(),
      bundler: z.url(),
      thresholdValue: z.string().refine(
        (val) => {
          const num = Number(val);
          return Number.isFinite(num);
        },
        {
          message: "Must be a valid float value",
        }
      ),
      entryPoint: z.string(),
      paymasterAddress: z.string().transform((val) => {
        const address = addressSchema.parse(val.trim());
        return address;
      }),
    })
  ),
});

export type RawAppConfig = z.infer<typeof appConfigSchema>;

export interface AppConfig {
  port: number;
  signerPrivateKey: string;
  signerAddress: string;
  entrypoints: Address[];
  paymasterVerificationGasLimit: bigint;
  supportedNetworks: {
    chainId: number;
    rpc: string;
    bundler: string;
    thresholdValue: string;
    entryPoint: string;
    paymasterAddress: Address;
  }[];
}

export function parseConfig(rawConfig: RawAppConfig): AppConfig {
  return {
    port: rawConfig.port,
    signerPrivateKey: rawConfig.signerPrivateKey,
    signerAddress: rawConfig.signerAddress,
    entrypoints: [...rawConfig.entrypoints],
    paymasterVerificationGasLimit: rawConfig.paymasterVerificationGasLimit,
    supportedNetworks: [...rawConfig.supportedNetworks],
  };
}

export async function loadConfig(configPath: string): Promise<AppConfig> {
  const file = Bun.file(configPath);
  const rawConfig = await file.json();

  const parseResult = appConfigSchema.safeParse({
    ...rawConfig,
    port: process.env.PORT ? parseInt(process.env.PORT) : 8080,
    signerPrivateKey: process.env.SIGNER_PRIVATE_KEY,
    signerAddress: process.env.SIGNER_ADDRESS,
  });

  if (!parseResult.success) {
    throw new Error(`Invalid config: ${parseResult.error.message}`);
  }

  return parseConfig(parseResult.data);
}
