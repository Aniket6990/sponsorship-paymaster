import { hexToNumber } from "viem";
import { getPaymasterDataSchema } from "../../types";
import { createMethodHandler } from "../createMethodHandler";
import { APIError } from "../../utils";
import { Paymaster } from "../../paymaster";
import { privateKeyToAccount } from "viem/accounts";

export const pmGetPaymasterData = createMethodHandler({
  method: "pm_getPaymasterData",
  schema: getPaymasterDataSchema,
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

    const hex = (Number((date.valueOf() / 1000).toFixed(0)) + 600).toString(16);
    const hex1 = (Number((date.valueOf() / 1000).toFixed(0)) - 60).toString(16);
    let str = "0x";
    let str1 = "0x";
    for (let i = 0; i < 14 - hex.length; i++) {
      str += "0";
    }
    for (let i = 0; i < 14 - hex1.length; i++) {
      str1 += "0";
    }
    str += hex;
    str1 += hex1;

    const paymaster = new Paymaster({ ep7Pvgl: paymasterVerificationGasLimit });

    const resp = await paymaster.signV07(
      params[0],
      params[1],
      network.paymasterAddress,
      network.rpc,
      network.bundler,
      signer,
      false,
      false
    );
    return resp;
  },
});
