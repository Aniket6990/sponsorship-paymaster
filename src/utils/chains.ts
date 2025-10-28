import {
  arbitrum,
  base,
  baseSepolia,
  bsc,
  linea,
  mainnet,
  optimism,
  polygon,
  polygonAmoy,
  sepolia,
  type Chain,
} from "viem/chains";

/**
 * Chains we can name in startup logs. Unlisted chain ids still work — they are
 * simply logged as `Chain <id>`.
 */
const knownChains: Chain[] = [
  mainnet,
  arbitrum,
  base,
  bsc,
  optimism,
  polygon,
  linea,
  sepolia,
  baseSepolia,
  polygonAmoy,
];

const chainNames = new Map<number, string>(
  knownChains.map((chain) => [chain.id, chain.name])
);

export function getChainName(chainId: number): string {
  return chainNames.get(chainId) ?? `Chain ${chainId}`;
}

/**
 * Loggable form of a URL: keeps scheme, host and path, drops credentials,
 * query string and fragment (RPC URLs often carry API keys in the query).
 */
export function redactUrl(value: string): string {
  try {
    const url = new URL(value);
    const path = url.pathname.replace(/\/$/, "");
    return `${url.protocol}//${url.host}${path}`;
  } catch {
    return "<invalid-url>";
  }
}
