/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  createPublicClient,
  http,
  toHex,
  hexToBytes,
  Address,
  Hex,
  PrivateKeyAccount,
  getContract,
  encodePacked,
  concatHex,
} from "viem";
import { PackedUserOperation, UserOperation } from "viem/account-abstraction";
import SingletonPaymasterABI from "../abi/SingletonPaymasterAbi";

interface ConstructorParams {
  ep7Pvgl: bigint;
}

export class Paymaster {
  EP7_PVGL: bigint;

  constructor(params: ConstructorParams) {
    this.EP7_PVGL = params.ep7Pvgl;
  }

  packUint(high128: bigint, low128: bigint): Hex {
    return toHex((high128 << 128n) + low128, { size: 32 });
  }

  buildPaymasterDataForUserOp(): Hex {
    return concatHex([
      // 51 bytes padding so byte[52] is the flags byte
      `0x${"00".repeat(52)}` as Hex,

      // flags + validity window
      encodePacked(
        ["uint8", "uint48", "uint48"],
        [
          1, // allowAllBundlers = 1, VERIFYING_MODE = 0
          0, // validUntil
          0, // validAfter
        ]
      ),
    ]);
  }

  async getPaymasterData(
    userOp: any,
    paymasterContract: any,
    signer: PrivateKeyAccount
  ) {
    // actual signing...
    console.log("reading contract");
    const hash = await paymasterContract.read.getHash([0, userOp]);
    console.log("read complete");

    const sig = await signer.signMessage({
      message: { raw: hexToBytes(hash) },
    });
    console.log(userOp.paymasterAndData);
    const pd = ("0x" + userOp.paymasterAndData.slice(106)) as Hex;
    console.log(pd);
    const paymasterData = concatHex([pd, sig as Hex]);

    return paymasterData;
  }

  async signV07(
    op: UserOperation<"0.7">,
    entryPoint: Address,
    paymasterAddress: Address,
    rpc: string,
    bundlerRpc: string,
    signer: PrivateKeyAccount,
    estimate: boolean,
    stub: boolean
  ) {
    try {
      const publicClient = createPublicClient({ transport: http(rpc) });
      const paymasterContract = getContract({
        address: paymasterAddress as Address,
        abi: SingletonPaymasterABI,
        client: publicClient,
      });
      let userOp = { ...op };
      if (!userOp.signature) {
        userOp.signature = "0x";
      }
      let initCode = "0x" as Hex;
      if (userOp.factory && userOp.factoryData)
        initCode = concatHex([
          userOp.factory as Hex,
          userOp.factoryData ?? "0x",
        ]);

      const paymasterPostOpGasLimit = BigInt(40000n);
      const accountGasLimits = this.packUint(
        BigInt(userOp.verificationGasLimit),
        BigInt(userOp.callGasLimit)
      );
      const gasFees = this.packUint(
        BigInt(userOp.maxPriorityFeePerGas),
        BigInt(userOp.maxFeePerGas)
      );
      const packedUserOp: PackedUserOperation = {
        sender: userOp.sender,
        nonce: userOp.nonce,
        initCode: initCode,
        callData: userOp.callData,
        accountGasLimits: accountGasLimits,
        preVerificationGas: userOp.preVerificationGas,
        gasFees: gasFees,
        paymasterAndData: this.buildPaymasterDataForUserOp(),
        signature: userOp.signature,
      };

      const paymasterData = await this.getPaymasterData(
        packedUserOp,
        paymasterContract,
        signer
      );

      if (stub) {
        return {
          paymaster: paymasterAddress,
          paymasterData: paymasterData,
          paymasterVerificationGasLimit: toHex(this.EP7_PVGL),
          paymasterPostOpGasLimit: toHex(paymasterPostOpGasLimit),
        };
      }

      return {
        paymaster: paymasterAddress,
        paymasterData: paymasterData,
      };
    } catch (err: any) {
      throw new Error("Error: " + err.message);
    }
  }
}
