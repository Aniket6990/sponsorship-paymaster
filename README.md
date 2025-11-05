# ERC-4337 Sponsorship Paymaster

A self-hosted, permissioned **ERC-4337 (account abstraction) paymaster** service that sponsors gas for user operations. End users pay nothing and need no native gas token — the paymaster covers the gas, and the service authorises each userOperation by signing it.

The service is a thin, auditable RPC layer around **Pimlico's audited [SingletonPaymaster v0.7](https://github.com/pimlicolabs/singleton-paymaster) contracts** — no custom smart contracts. It receives ERC-4337 paymaster RPC calls from wallets, validates them, and returns a signed `paymasterAndData` payload that authorises the userOperation to be sponsored.

For building and deploying the contract itself, refer to Pimlico's guide: **[pimlicolabs/singleton-paymaster](https://github.com/pimlicolabs/singleton-paymaster)**.

Built with **TypeScript, Hono, viem and zod**, running on the **Bun** runtime.

---

## Table of contents

- [RPC methods](#rpc-methods)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [API examples](#api-examples)
- [Credits](#credits)

---

## RPC methods

| Method | Purpose |
|---|---|
| `pm_supportedEntryPoints` | Returns the allow-listed EntryPoint addresses. |
| `pm_getPaymasterStubData` | Returns paymaster fields **plus** gas limits, for gas estimation by the bundler. |
| `pm_getPaymasterData` | Returns the final signed `paymasterAndData` for submission. |

Transport details:

- `POST /rpc` — main JSON-RPC endpoint
- `POST /v1/rpc` — versioned alias (the version segment is currently informational, all requests are served as `v1`)
- `GET /health` — liveness probe, returns `OK`
- Requests **must** send `Content-Type: application/json`; anything else is rejected with a JSON-RPC error object
- Errors follow JSON-RPC 2.0 (`{ "jsonrpc": "2.0", "id": …, "error": { "message": … } }`) with a matching HTTP status

---

## Quick start

**Prerequisites:** [Bun](https://bun.sh) ≥ 1.1, and a deployed + funded [SingletonPaymaster v0.7](https://github.com/pimlicolabs/singleton-paymaster) instance on each chain you want to support.

```bash
# 1. install dependencies
bun install

# 2. environment (PORT, SIGNER_PRIVATE_KEY, SIGNER_ADDRESS)
cp .env.example .env
#    → edit .env with the real signer key

# 3. runtime config (chains, RPCs, paymaster addresses)
cp example.config.json config.json
#    → edit config.json: bundler API key, paymasterAddress per chain

# 4. run
bun run dev            # hot reload
# or
bun run src/index.ts   # plain start
```

The service boots, loads `./config.json`, validates it, and listens on `PORT` (default `8080`):

```bash
curl http://localhost:8080/health
# OK
```

### Docker

The `Dockerfile` copies `config.json` from the build context into the release image, so it must exist next to the `Dockerfile` when you build:

```bash
cp example.config.json config.json   # then edit it
docker build -t paymaster .
docker run --rm -p 8080:8080 --env-file .env paymaster
```

To keep the config out of the image entirely, build without it, or override it at run time:

```bash
docker run --rm -p 8080:8080 --env-file .env \
  -v "$PWD/config.json:/app/config.json:ro" \
  paymaster
```

Neither `config.json` nor `.env` is committed to the repository — both are git-ignored, so per-environment chains and secrets stay out of version control.

---

## Configuration

The service reads **two** sources: a JSON file (chains and policy) and environment variables (secrets).

### Environment variables (`.env`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | no | HTTP port for `Bun.serve`. Default `8080`. |
| `SIGNER_PRIVATE_KEY` | yes | 32-byte hex private key of the paymaster signer. Signs every `paymasterData`. |
| `SIGNER_ADDRESS` | yes | Address of the signer (informational; must correspond to the key). |

> `PORT`, `SIGNER_PRIVATE_KEY` and `SIGNER_ADDRESS` always come from the environment — values for these keys inside `config.json` are ignored.

### `config.json`

Start from [`example.config.json`](example.config.json) — it ships with Sepolia (`11155111`), Polygon Amoy (`80002`) and Base Sepolia (`84532`), all using EntryPoint v0.7.

```jsonc
{
  "entrypoints": "0x0000000071727De22E5E9d8BAf0edAc6f37da032", // comma-separated allow-list
  "paymasterVerificationGasLimit": "0x30000",                  // hex → bigint
  "supportedNetworks": [
    {
      "chainId": 11155111,
      "rpc": "https://…",             // JSON-RPC node, used for on-chain reads
      "bundler": "https://…",         // ERC-4337 bundler endpoint
      "thresholdValue": "0.1",
      "entryPoint": "0x…",
      "paymasterAddress": "0x…"       // deployed singleton paymaster on this chain
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| `entrypoints` | string | Comma-separated EntryPoint addresses. Any request whose entryPoint is not in this list is rejected. |
| `paymasterVerificationGasLimit` | hex string | `paymasterVerificationGasLimit` encoded into `paymasterAndData` (default `0x30000` = 196 608). |
| `supportedNetworks[].chainId` | number | Chain served by this entry. Requests for other chains get `Chain not supported`. |
| `supportedNetworks[].rpc` | URL | Node used to read `getHash` from the paymaster contract. |
| `supportedNetworks[].bundler` | URL | Bundler endpoint used by the gas-estimation path. |
| `supportedNetworks[].thresholdValue` | numeric string | Reserved for per-chain sponsorship policy (not enforced yet). |
| `supportedNetworks[].entryPoint` | string | Reserved per-chain EntryPoint (not enforced yet — the global `entrypoints` list is authoritative). |
| `supportedNetworks[].paymasterAddress` | address | Singleton paymaster address on that chain. |

---

## API examples

### Supported entry points

```bash
curl -s http://localhost:8080/rpc \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"pm_supportedEntryPoints","params":[]}'
```

```json
{ "jsonrpc": "2.0", "id": 1, "result": ["0x0000000071727De22E5E9d8BAf0edAc6f37da032"] }
```

### Stub data (gas estimation)

`params` = `[userOperation, entryPoint, chainId (hex)]`

```bash
curl -s http://localhost:8080/rpc \
  -H 'content-type: application/json' \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "pm_getPaymasterStubData",
    "params": [
      {
        "sender": "0x1111111111111111111111111111111111111111",
        "nonce": "0x0",
        "callData": "0x",
        "callGasLimit": "0x30000",
        "verificationGasLimit": "0x30000",
        "preVerificationGas": "0x0",
        "maxFeePerGas": "0x1",
        "maxPriorityFeePerGas": "0x1",
        "signature": "0x"
      },
      "0x0000000071727De22E5E9d8BAf0edAc6f37da032",
      "0xaa36a7"
    ]
  }'
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "paymaster": "0x…",
    "paymasterData": "0x…",
    "paymasterVerificationGasLimit": "0x30000",
    "paymasterPostOpGasLimit": "0x9c40"
  }
}
```

`pm_getPaymasterData` takes the same `params` and returns only `{ paymaster, paymasterData }` — the payload to submit with the userOperation.

---

## Credits

Built on **[Pimlico](https://pimlico.io)'s paymaster work**:

- **[pimlicolabs/singleton-paymaster](https://github.com/pimlicolabs/singleton-paymaster)** — the audited `SingletonPaymaster` v0.7 contract this service signs for. Contract sources, build scripts, deployment and funding guide all live there; this repository contains **no** contract code of its own.
- The contract ABI is vendored from that repository at [`src/abi/SingletonPaymasterAbi.ts`](src/abi/SingletonPaymasterAbi.ts).

Thanks to the Pimlico team for publishing an audited, open-source singleton paymaster — it is what made shipping this service possible without writing or auditing contracts from scratch.
