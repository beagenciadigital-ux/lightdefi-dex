import type { Address } from "viem";

export const ROUTER_V2: Address = "0x10ED43C718714eb63d5aA57B78B54704E256024E";
export const FACTORY_V2: Address = "0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73";
export const WBNB: Address = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";
export const LIGHT: Address = "0x842668E2B9A73240aBF6532DEdC89c9c3e050C98";
export const POOL_FEE_BPS = 25; // 0,25% por troca nas pools V2 da PancakeSwap

export type Token = {
  symbol: string;
  name: string;
  address: Address | "native";
  decimals: number;
  color: string;
  coingeckoId?: string;
  featured?: boolean;
};

// LIGHT verificado on-chain em 25/12/2026: símbolo LIGHT, nome "Light DeFi", 9 decimais.
export const TOKENS: Token[] = [
  { symbol: "LIGHT", name: "Light DeFi", address: LIGHT, decimals: 9, color: "#f59e0b", featured: true },
  { symbol: "BNB", name: "BNB", address: "native", decimals: 18, color: "#f0b90b", coingeckoId: "binancecoin" },
  { symbol: "WBNB", name: "Wrapped BNB", address: WBNB, decimals: 18, color: "#d97706", coingeckoId: "binancecoin" },
  { symbol: "USDT", name: "Tether USD", address: "0x55d398326f99059fF775485246999027B3197955", decimals: 18, color: "#26a17b", coingeckoId: "tether" },
  { symbol: "USDC", name: "USD Coin", address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", decimals: 18, color: "#2775ca", coingeckoId: "usd-coin" },
  { symbol: "BUSD", name: "Binance USD", address: "0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56", decimals: 18, color: "#eab308", coingeckoId: "binance-usd" },
  { symbol: "CAKE", name: "PancakeSwap Token", address: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82", decimals: 18, color: "#d1884f", coingeckoId: "pancakeswap-token" },
  { symbol: "BTCB", name: "Bitcoin BEP2", address: "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c", decimals: 18, color: "#f7931a", coingeckoId: "bitcoin" },
  { symbol: "ETH", name: "Ethereum", address: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", decimals: 18, color: "#627eea", coingeckoId: "ethereum" },
];

export function tokenAddress(t: Token): Address {
  return t.address === "native" ? WBNB : t.address;
}

/** Rota de troca: direta se envolve WBNB, senão via WBNB (mais liquidez). */
export function swapPath(from: Token, to: Token): Address[] {
  const a = tokenAddress(from);
  const b = tokenAddress(to);
  if (a === WBNB || b === WBNB) return [a, b];
  return [a, WBNB, b];
}
