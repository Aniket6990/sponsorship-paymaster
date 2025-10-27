import { hexToNumber } from "viem";
import { getPaymasterStubDataSchema } from "../../types";
import { createMethodHandler } from "../createMethodHandler";
import { APIError } from "../../utils";
import { Paymaster } from "../../paymaster";
import { privateKeyToAccount } from "viem/accounts";

export const pmGetPaymasterStubData = createMethodHandler({
  method: "pm_getPaymasterStubData",
  schema: getPaymasterStubDataSchema,
  handler: async ({ rpcHandler, params }) => {
    const {
      supportedNetworks,
      signerPrivateKey,
      entrypoints,
      paymasterVerificationGasLimit,
    } = rpcHandler.config;
    const chainId = hexToNumber(params[2]);
    const network = supportedNetworks.find((n) => n.chainId === chainId);

    if (!network) {
      throw new APIError("BAD_REQUEST", {
        message: "Chain not supported",
      });
    }

    if (!entrypoints.includes(params[1])) {
      throw new APIError("BAD_REQUEST", {
        message: "Entrypoint not supported",
      });
    }

    const signer = privateKeyToAccount(signerPrivateKey as `0x${string}`);

    const date = new Date();

    const paymaster = new Paymaster({ ep7Pvgl: paymasterVerificationGasLimit });

    const resp = await paymaster.signV07(
      params[0],
      params[1],
      network.paymasterAddress,
      network.rpc,
      network.bundler,
      signer,
      false,
      true
    );
    return resp;
  },
});
