/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  createPublicClient,
  http,
  toHex,
  concat,
  hexToBytes,
  Address,
  Hex,
  PrivateKeyAccount,
  getContract,
  encodePacked,
  concatHex,
} from "viem";
import {
  createBundlerClient,
  PackedUserOperation,
  UserOperation,
} from "viem/account-abstraction";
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

  packPaymasterData(
    paymaster: string,
    paymasterVerificationGasLimit: bigint,
    postOpGasLimit: bigint,
    paymasterData?: Hex
  ): Hex {
    return concat([
      paymaster as Hex,
      this.packUint(paymasterVerificationGasLimit, postOpGasLimit),
      (paymasterData ?? "0x") as Hex,
    ]);
  }
  buildPaymasterAndDataForHash(
    paymaster: Address,
    verificationGas: bigint,
    postOpGas: bigint
  ): Hex {
    return encodePacked(
      ["address", "uint128", "uint128", "uint8", "uint48", "uint48"],
      [
        paymaster,
        verificationGas,
        postOpGas,
        1, // allowAllBundlers=1, VERIFYING_MODE=0
        0,
        0,
      ]
    );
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
      const bundlerClient = createBundlerClient({
        transport: http(bundlerRpc),
      });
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
      if (estimate) {
        userOp.paymaster = paymasterAddress;
        userOp.paymasterVerificationGasLimit = this.EP7_PVGL;
        userOp.paymasterPostOpGasLimit = paymasterPostOpGasLimit;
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
          paymasterAndData: this.buildPaymasterAndDataForHash(
            paymasterAddress,
            this.EP7_PVGL,
            paymasterPostOpGasLimit
          ),

          //   paymasterAndData: this.buildPaymasterDataForUserOp(),
          signature: userOp.signature,
        };
        userOp.paymasterData = await this.getPaymasterData(
          packedUserOp,
          paymasterContract,
          signer
        );
        const response = await bundlerClient.estimateUserOperationGas({
          ...userOp,
          entryPointAddress: entryPoint,
        });
        userOp.verificationGasLimit = response.verificationGasLimit;
        userOp.callGasLimit = response.callGasLimit;
        userOp.preVerificationGas = response.preVerificationGas;
      }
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
        paymasterAndData: this.buildPaymasterAndDataForHash(
          paymasterAddress,
          this.EP7_PVGL,
          paymasterPostOpGasLimit
        ),
        // paymasterAndData: this.buildPaymasterDataForUserOp(),
        signature: userOp.signature,
      };

      const paymasterData = await this.getPaymasterData(
        packedUserOp,
        paymasterContract,
        signer
      );
      let returnValue;
      if (estimate) {
        returnValue = {
          paymaster: paymasterAddress,
          paymasterData: paymasterData,
          preVerificationGas: toHex(BigInt(packedUserOp.preVerificationGas)),
          verificationGasLimit: toHex(BigInt(userOp.verificationGasLimit)),
          callGasLimit: toHex(BigInt(userOp.callGasLimit)),
          paymasterVerificationGasLimit: toHex(this.EP7_PVGL),
          paymasterPostOpGasLimit: toHex(paymasterPostOpGasLimit),
        };
      } else {
        returnValue = {
          paymaster: paymasterAddress,
          paymasterData: paymasterData,
          // paymasterVerificationGasLimit: toHex(this.EP7_PVGL),
          // paymasterPostOpGasLimit: toHex(paymasterPostOpGasLimit),
        };
        if (stub) {
          returnValue = {
            paymaster: paymasterAddress,
            paymasterData: paymasterData,
            paymasterVerificationGasLimit: toHex(this.EP7_PVGL),
            paymasterPostOpGasLimit: toHex(paymasterPostOpGasLimit),
          };
        } else {
          returnValue = {
            paymaster: paymasterAddress,
            paymasterData: paymasterData,
            // paymasterVerificationGasLimit: toHex(this.EP7_PVGL),
            // paymasterPostOpGasLimit: toHex(paymasterPostOpGasLimit),
          };
        }
      }

      return returnValue;
    } catch (err: any) {
      throw new Error("Error: " + err.message);
    }
  }
}
