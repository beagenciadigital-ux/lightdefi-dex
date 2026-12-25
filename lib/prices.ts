"use client";
import { useQuery } from "@tanstack/react-query";
import { TOKENS } from "./tokens";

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
