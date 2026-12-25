"use client";
import Link from "next/link";
import { Sun, ExternalLink, Plus } from "lucide-react";
import { formatUnits, zeroAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { TOKENS, FACTORY_V2, tokenAddress, type Token } from "@/lib/tokens";
import { factoryAbi, pairAbi } from "@/lib/abis";
import { fmtAmount, fmtUsd } from "@/lib/format";
import { useTokenUsdPrices } from "@/lib/prices";
import { TokenIcon } from "./token-select";

const bySymbol = (s: string) => TOKENS.find((t) => t.symbol === s)!;
const FEATURED: [Token, Token][] = [
  [bySymbol("LIGHT"), bySymbol("BNB")],
  [bySymbol("BNB"), bySymbol("USDT")],
  [bySymbol("CAKE"), bySymbol("BNB")],
  [bySymbol("BTCB"), bySymbol("BNB")],
  [bySymbol("ETH"), bySymbol("BNB")],
  [bySymbol("USDT"), bySymbol("USDC")],
];

export function PoolsList() {
  const prices = useTokenUsdPrices();
  const { data: pairAddresses } = useReadContracts({
    contracts: FEATURED.map(([a, b]) => ({
      address: FACTORY_V2, abi: factoryAbi, functionName: "getPair" as const,
      args: [tokenAddress(a), tokenAddress(b)] as const,
    })),
  });
  const pairs = FEATURED.map(([a, b], i) => ({
    a, b, pair: pairAddresses?.[i]?.result as Address | undefined,
  }));
  const { data: reservesData } = useReadContracts({
    contracts: pairs.flatMap((p) =>
      p.pair && p.pair !== zeroAddress
        ? [{ address: p.pair, abi: pairAbi, functionName: "getReserves" as const },
           { address: p.pair, abi: pairAbi, functionName: "token0" as const }]
        : []),
    query: { enabled: pairs.some((p) => p.pair && p.pair !== zeroAddress), refetchInterval: 30_000 },
  });

  let cursor = 0;
  const rows = pairs.map((p) => {
    if (!p.pair || p.pair === zeroAddress) return { ...p, exists: false as const };
    const reserves = reservesData?.[cursor]?.result as readonly [bigint, bigint, number] | undefined;
    const token0 = reservesData?.[cursor + 1]?.result as Address | undefined;
    cursor += 2;
    if (!reserves || !token0) return { ...p, exists: true as const, loading: true };
    const aIsToken0 = token0.toLowerCase() === tokenAddress(p.a).toLowerCase();
    const reserveA = Number(formatUnits(aIsToken0 ? reserves[0] : reserves[1], p.a.decimals));
    const reserveB = Number(formatUnits(aIsToken0 ? reserves[1] : reserves[0], p.b.decimals));
    // Preço em dólar por símbolo; o do LIGHT já vem derivado da pool LIGHT/WBNB.
    const priceA = prices[p.a.symbol];
    const priceB = prices[p.b.symbol];
    const derivedA = !priceA && priceB && reserveA > 0 ? (reserveB * priceB) / reserveA : priceA;
    const derivedB = !priceB && priceA && reserveB > 0 ? (reserveA * priceA) / reserveB : priceB;
    const reserveAUsd = derivedA ? reserveA * derivedA : null;
    const reserveBUsd = derivedB ? reserveB * derivedB : null;
    const tvl = reserveAUsd != null && reserveBUsd != null ? reserveAUsd + reserveBUsd : null;
    return { ...p, exists: true as const, reserveA, reserveB, tvl,
             priceA: derivedA ?? null, priceB: derivedB ?? null, reserveAUsd, reserveBUsd };
  });

  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <article key={i} className={`rounded-3xl border bg-card p-4 shadow-sm sm:p-5 ${i === 0 ? "border-primary ring-1 ring-primary/40" : "border-border"}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex -space-x-2"><TokenIcon token={row.a} size={36} /><TokenIcon token={row.b} size={36} /></span>
              <div>
                <h3 className="flex items-center gap-2 font-extrabold">
                  {row.a.symbol} / {row.b.symbol}
                  {i === 0 && <span className="flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground"><Sun size={11} /> POOL DA CASA</span>}
                </h3>
                <p className="text-xs text-muted-foreground">Taxa 0,25% · V2</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Liquidez (TVL)</p>
              <p className="text-lg font-extrabold">{row.exists && "tvl" in row ? fmtUsd(row.tvl ?? null) : row.exists ? "…" : "—"}</p>
            </div>
          </div>
          {row.exists && "reserveA" in row && row.reserveA != null ? (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                Reservas: <strong className="text-foreground">{fmtAmount(row.reserveA)} {row.a.symbol}</strong>
                {row.reserveAUsd != null ? <> (≈ {fmtUsd(row.reserveAUsd)})</> : null} +{" "}
                <strong className="text-foreground">{fmtAmount(row.reserveB ?? 0)} {row.b.symbol}</strong>
                {row.reserveBUsd != null ? <> (≈ {fmtUsd(row.reserveBUsd)})</> : null}
              </p>
              {(row.priceA != null || row.priceB != null) && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {row.priceA != null ? <>1 {row.a.symbol} ≈ {fmtUsd(row.priceA)}</> : null}
                  {row.priceA != null && row.priceB != null ? " · " : null}
                  {row.priceB != null ? <>1 {row.b.symbol} ≈ {fmtUsd(row.priceB)}</> : null}
                </p>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              {row.exists ? "Lendo reservas on-chain…" : "Pool ainda não criada — quem adicionar liquidez primeiro cria o par e define o preço inicial."}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/liquidity/?a=${row.a.symbol}&b=${row.b.symbol}`}
              className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
              <Plus size={15} /> Adicionar liquidez
            </Link>
            {row.exists && row.pair && (
              <a href={`https://bscscan.com/address/${row.pair}`} target="_blank" rel="noreferrer"
                className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted">
                Contrato da pool <ExternalLink size={14} />
              </a>
            )}
          </div>
        </article>
      ))}
      <p className="pt-2 text-center text-xs text-muted-foreground">
        TVL lido das reservas on-chain + preço USD público. APR depende do volume de trocas e não é exibido pra não inventar número.
      </p>
    </div>
  );
}
