"use client";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatUnits, zeroAddress, type Address } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { FACTORY_V2, LIGHT, TOKENS, WBNB, type Token } from "./tokens";
import { factoryAbi, pairAbi } from "./abis";

/** Preços USD via CoinGecko (API pública sem chave). Falha graciosa: retorna {}. */
export function useUsdPrices() {
  const ids = [...new Set(TOKENS.map((t) => t.coingeckoId).filter(Boolean))].join(",");
  return useQuery<Record<string, number>>({
    queryKey: ["usd-prices", ids],
    queryFn: async () => {
      try {
        const res = await fetch(
          `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`
        );
        if (!res.ok) return {};
        const data = (await res.json()) as Record<string, { usd?: number }>;
        const out: Record<string, number> = {};
        for (const [id, v] of Object.entries(data)) if (v?.usd) out[id] = v.usd;
        return out;
      } catch {
        return {};
      }
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

/**
 * Preço do LIGHT em dólar derivado ON-CHAIN: reservas da pool LIGHT/WBNB
 * (PancakeSwap V2) × preço do BNB em dólar. O LIGHT não tem id confiável
 * no CoinGecko, então a pool é a fonte. Sem pool/preço do BNB: undefined.
 */
export function useLightUsdPrice(bnbUsd: number | undefined) {
  const { data: pair } = useReadContract({
    address: FACTORY_V2, abi: factoryAbi, functionName: "getPair",
    args: [LIGHT, WBNB],
  });
  const pairAddress = pair && pair !== zeroAddress ? (pair as Address) : undefined;
  const { data } = useReadContracts({
    contracts: pairAddress
      ? [
          { address: pairAddress, abi: pairAbi, functionName: "getReserves" as const },
          { address: pairAddress, abi: pairAbi, functionName: "token0" as const },
        ]
      : [],
    query: { enabled: !!pairAddress, refetchInterval: 30_000 },
  });
  return useMemo(() => {
    const reserves = data?.[0]?.result as readonly [bigint, bigint, number] | undefined;
    const token0 = data?.[1]?.result as Address | undefined;
    if (!reserves || !token0 || !bnbUsd) return undefined;
    const lightIsToken0 = token0.toLowerCase() === LIGHT.toLowerCase();
    const reserveLight = Number(formatUnits(lightIsToken0 ? reserves[0] : reserves[1], 9));
    const reserveWbnb = Number(formatUnits(lightIsToken0 ? reserves[1] : reserves[0], 18));
    if (!(reserveLight > 0) || !(reserveWbnb > 0)) return undefined;
    return (reserveWbnb / reserveLight) * bnbUsd;
  }, [data, bnbUsd]);
}

const USDT = TOKENS.find((t) => t.symbol === "USDT")!.address as Address;
const STABLES = new Set(["USDT", "USDC", "BUSD"]);

/**
 * Fallback ON-CHAIN do preço do BNB em dólar (pool WBNB/USDT), pra tela
 * nunca ficar sem dólar se o CoinGecko cair/limitar. USDT ≈ US$ 1.
 */
export function useBnbUsdOnChain() {
  const { data: pair } = useReadContract({
    address: FACTORY_V2, abi: factoryAbi, functionName: "getPair",
    args: [WBNB, USDT],
  });
  const pairAddress = pair && pair !== zeroAddress ? (pair as Address) : undefined;
  const { data } = useReadContracts({
    contracts: pairAddress
      ? [
          { address: pairAddress, abi: pairAbi, functionName: "getReserves" as const },
          { address: pairAddress, abi: pairAbi, functionName: "token0" as const },
        ]
      : [],
    query: { enabled: !!pairAddress, refetchInterval: 60_000 },
  });
  return useMemo(() => {
    const reserves = data?.[0]?.result as readonly [bigint, bigint, number] | undefined;
    const token0 = data?.[1]?.result as Address | undefined;
    if (!reserves || !token0) return undefined;
    const wbnbIsToken0 = token0.toLowerCase() === WBNB.toLowerCase();
    const reserveWbnb = Number(formatUnits(wbnbIsToken0 ? reserves[0] : reserves[1], 18));
    const reserveUsdt = Number(formatUnits(wbnbIsToken0 ? reserves[1] : reserves[0], 18));
    if (!(reserveWbnb > 0) || !(reserveUsdt > 0)) return undefined;
    return reserveUsdt / reserveWbnb;
  }, [data]);
}

/**
 * Preço em dólar por símbolo de token (LIGHT derivado da pool, resto
 * CoinGecko, BNB com fallback on-chain, stablecoins ≈ US$ 1).
 * Token importado/desconhecido: sem preço (undefined) — a tela só omite o dólar.
 */
export function useTokenUsdPrices(): Record<string, number | undefined> {
  const { data: prices } = useUsdPrices();
  const bnbOnChain = useBnbUsdOnChain();
  const bnbUsd = prices?.["binancecoin"] ?? bnbOnChain;
  const lightUsd = useLightUsdPrice(bnbUsd);
  return useMemo(() => {
    const out: Record<string, number | undefined> = {};
    for (const t of TOKENS) {
      out[t.symbol] =
        t.symbol === "LIGHT" ? lightUsd
        : t.symbol === "BNB" || t.symbol === "WBNB" ? bnbUsd
        : STABLES.has(t.symbol) ? (t.coingeckoId ? prices?.[t.coingeckoId] : undefined) ?? 1
        : t.coingeckoId ? prices?.[t.coingeckoId] : undefined;
    }
    return out;
  }, [prices, lightUsd, bnbUsd]);
}

/** Valor em dólar de uma quantidade; null quando não há preço (fallback gracioso). */
export function usdValue(
  token: Token,
  amount: number | null | undefined,
  prices: Record<string, number | undefined>
): number | null {
  const price = prices[token.symbol];
  if (price == null || amount == null || !isFinite(amount)) return null;
  return amount * price;
}
